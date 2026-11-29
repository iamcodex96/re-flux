<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { frameCoordinator } from '@lib';
import type { Subscription } from 'rxjs';
import { useAppStore } from '../stores/app';
import { listMotionSources, subscribeMotionSources, type RegisteredMotionSource } from '../motion/sources';

const props = defineProps<{ active: boolean }>();

const store = useAppStore();
const copy = computed(() => store.app.view.telemetryDock);

const HISTORY = 60;
const sources = ref<RegisteredMotionSource[]>(listMotionSources());
const clockActive = ref(false);
const samples = ref<number[]>([]);
const fps = ref(0);

let metricsSubscription: Subscription | null = null;
let unsubscribeSources: (() => void) | null = null;
let lastTotal = -1;
let lastAt = 0;

/**
 * Observes `metrics$` only while the dock is open. `metrics$` never requests a frame itself: with every scene paused
 * the clock stops, the stream reports `clockActive: false`, and the dock reads "Idle" (AC-DESIGN-006-3).
 */
function start(): void {
  sources.value = listMotionSources();
  unsubscribeSources = subscribeMotionSources(() => { sources.value = listMotionSources(); });
  metricsSubscription = frameCoordinator.metrics$.subscribe((metrics) => {
    clockActive.value = metrics.clockActive;
    if (!metrics.clockActive) {
      lastAt = 0;
      fps.value = 0;
      return;
    }
    if (metrics.totalFrames === lastTotal) return;
    lastTotal = metrics.totalFrames;
    const now = performance.now();
    if (lastAt > 0) fps.value = Math.round(1000 / Math.max(1, now - lastAt));
    lastAt = now;
    samples.value = [...samples.value.slice(-(HISTORY - 1)), metrics.lastFrameWorkMs];
  });
}

function stop(): void {
  metricsSubscription?.unsubscribe();
  metricsSubscription = null;
  unsubscribeSources?.();
  unsubscribeSources = null;
  lastAt = 0;
  lastTotal = -1;
}

watch(() => props.active, (active) => { if (active) start(); else stop(); }, { immediate: true });
onBeforeUnmount(stop);

const sparkline = computed(() => {
  const values = samples.value;
  if (values.length < 2) return '';
  const max = Math.max(1, ...values);
  return values.map((value, index) => `${(index / (HISTORY - 1)) * 120},${28 - (value / max) * 26}`).join(' ');
});
const summary = computed(() => {
  const values = samples.value;
  if (values.length === 0) return copy.value.noFrames;
  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  return copy.value.summary
    .replace('{avg}', average.toFixed(2))
    .replace('{max}', Math.max(...values).toFixed(2))
    .replace('{count}', String(values.length));
});
</script>

<template>
  <section class="telemetry-dock" :aria-label="copy.title">
    <h2 class="telemetry-dock__title">{{ copy.title }}</h2>
    <dl class="telemetry-dock__stats">
      <div>
        <dt>{{ copy.clock }}</dt>
        <dd data-telemetry-clock>{{ clockActive ? copy.running : copy.idle }}</dd>
      </div>
      <div>
        <dt>{{ copy.rate }}</dt>
        <dd>{{ clockActive ? `${fps} fps` : '—' }}</dd>
      </div>
    </dl>
    <svg class="telemetry-dock__spark" viewBox="0 0 120 30" role="img" :aria-label="summary" preserveAspectRatio="none">
      <polyline v-if="sparkline" :points="sparkline" fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke" />
    </svg>
    <p class="telemetry-dock__summary">{{ summary }}</p>
    <h3 class="telemetry-dock__subtitle">{{ copy.sources }}</h3>
    <ul class="telemetry-dock__sources" data-telemetry-sources>
      <li v-for="source in sources" :key="source.id"><code>{{ source.primitive }}</code> <span>{{ source.label }}</span></li>
      <li v-if="sources.length === 0" class="telemetry-dock__empty">{{ copy.noSources }}</li>
    </ul>
  </section>
</template>

<style scoped lang="scss">
.telemetry-dock {
  display: grid;
  gap: var(--rx-space-2);
  width: min(22rem, calc(100vw - 2 * var(--rx-page-gutter)));
  padding: var(--rx-space-4);
  color: var(--rx-color-text);

  &__title { margin: 0; font-size: var(--rx-font-size-ui-large); font-weight: var(--rx-font-weight-ui); }
  &__subtitle { margin: var(--rx-space-2) 0 0; color: var(--rx-color-text-muted); font-size: var(--rx-font-size-label); font-weight: var(--rx-font-weight-ui); }

  &__stats {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--rx-space-3);
    margin: 0;

    dt { color: var(--rx-color-text-muted); font-size: var(--rx-font-size-label); }
    dd { margin: 0; font-family: var(--rx-font-mono), monospace; font-variant-numeric: tabular-nums; }
  }

  &__spark { width: 100%; height: 2rem; color: var(--rx-color-secondary); }
  &__summary { margin: 0; color: var(--rx-color-text-muted); font-size: var(--rx-font-size-label); }

  &__sources {
    display: grid;
    gap: var(--rx-space-1);
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: var(--rx-font-size-ui);

    li { display: flex; flex-wrap: wrap; gap: var(--rx-space-2); min-width: 0; overflow-wrap: anywhere; }
    span { color: var(--rx-color-text-muted); }
  }

  &__empty { color: var(--rx-color-text-muted); }
}
</style>
