<script setup lang="ts">
import { useAppStore } from '../stores/app';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { Subscription } from 'rxjs';
import { Subject } from 'rxjs';
import { frameCoordinator, type FrameCoordinatorMetrics } from '@lib';
import { animate, type DOMAnimation } from '@lib/dom';
import { bindSvgAttributes } from '@lib/svg';


const props = withDefaults(defineProps<{ motionEnabled?: boolean }>(), { motionEnabled: true });
const appStore = useAppStore();
const copy = computed(() => appStore.app.view.landingTelemetryStage);
const root = ref<HTMLElement | null>(null);
const nodePositions = [
  { x: '12%', y: '49%', delay: 0 },
  { x: '29%', y: '31%', delay: 140 },
  { x: '43%', y: '63%', delay: 270 },
  { x: '58%', y: '41%', delay: 420 },
  { x: '74%', y: '28%', delay: 560 },
  { x: '88%', y: '55%', delay: 700 },
];

/** The readout publishes at 4 Hz; the coordinator itself emits every frame while it is observed. */
const READOUT_INTERVAL_MS = 250;
const SPARKLINE_SAMPLES = 60;
/** Frame deltas above this clamp to the top of the sparkline (the trace lives in a 1000 x 300 viewBox). */
const SPARKLINE_MAX_MS = 50;
const SPARKLINE_TOP = 196;
const SPARKLINE_BOTTOM = 282;

let animations: DOMAnimation[] = [];
let observer: IntersectionObserver | null = null;
let motionQuery: MediaQueryList | null = null;
const visible = ref(false);
const prefersReducedMotion = ref(false);
const documentVisible = ref(true);
const paused = ref(false);
const deltaTrace = ref<SVGPathElement | null>(null);

interface TelemetryReadout {
  subscribers: number;
  pendingReads: number;
  pendingWrites: number;
  workMs: number;
  frameDeltaMs: number | null;
  clockActive: boolean;
}
const readout = ref<TelemetryReadout | null>(null);

let metricsSubscription: Subscription | null = null;
let traceSubscription: Subscription | null = null;
let readoutTimer: number | null = null;
const traceAttributes$ = new Subject<{ d: string }>();
const frameDeltas: number[] = [];
let latestMetrics: FrameCoordinatorMetrics | null = null;
let latestDelta: number | null = null;
let lastFrameAt = 0;
let lastTotalFrames = -1;

function sparklinePath(): string {
  if (frameDeltas.length === 0) return `M0 ${SPARKLINE_BOTTOM} L1000 ${SPARKLINE_BOTTOM}`;
  const step = 1000 / (SPARKLINE_SAMPLES - 1);
  const points = frameDeltas.map((delta, index) => {
    const x = (index + SPARKLINE_SAMPLES - frameDeltas.length) * step;
    const y = SPARKLINE_BOTTOM - (Math.min(delta, SPARKLINE_MAX_MS) / SPARKLINE_MAX_MS) * (SPARKLINE_BOTTOM - SPARKLINE_TOP);
    return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  return points.join(' ');
}

function observeMetrics(metrics: FrameCoordinatorMetrics): void {
  latestMetrics = metrics;
  if (metrics.totalFrames === lastTotalFrames) return;
  lastTotalFrames = metrics.totalFrames;
  const now = performance.now();
  if (lastFrameAt > 0 && metrics.clockActive) {
    latestDelta = now - lastFrameAt;
    frameDeltas.push(latestDelta);
    if (frameDeltas.length > SPARKLINE_SAMPLES) frameDeltas.shift();
  }
  lastFrameAt = metrics.clockActive ? now : 0;
}

function publishReadout(): void {
  if (!latestMetrics) return;
  readout.value = {
    subscribers: latestMetrics.activeFrameSubscribers,
    pendingReads: latestMetrics.pendingReadTasks,
    pendingWrites: latestMetrics.pendingWriteTasks,
    workMs: latestMetrics.lastFrameWorkMs,
    frameDeltaMs: latestMetrics.clockActive ? latestDelta : null,
    clockActive: latestMetrics.clockActive,
  };
  if (latestMetrics.clockActive) traceAttributes$.next({ d: sparklinePath() });
}

/** Observe `metrics$` only while the stage is visible and live. It never subscribes to `frames$`, so it cannot hold the clock. */
function startObserving(): void {
  if (metricsSubscription) return;
  lastFrameAt = 0;
  lastTotalFrames = -1;
  metricsSubscription = frameCoordinator.metrics$.subscribe(observeMetrics);
  readoutTimer = window.setInterval(publishReadout, READOUT_INTERVAL_MS);
  publishReadout();
}

function stopObserving(): void {
  metricsSubscription?.unsubscribe();
  metricsSubscription = null;
  if (readoutTimer !== null) window.clearInterval(readoutTimer);
  readoutTimer = null;
}

function togglePaused(): void {
  paused.value = !paused.value;
  syncPlayback();
}

const live = computed(() => props.motionEnabled && visible.value && !prefersReducedMotion.value && documentVisible.value && !paused.value);
const frameLabel = computed(() => {
  if (prefersReducedMotion.value) return copy.value.staticText.reducedMotion;
  if (!readout.value) return copy.value.staticText.measuring;
  if (!readout.value.clockActive || readout.value.frameDeltaMs === null) return copy.value.staticText.clockIdle;
  return `${readout.value.frameDeltaMs.toFixed(1)} ms`;
});
const pauseLabel = computed(() => (paused.value ? copy.value.staticText.playTelemetry : copy.value.staticText.pauseTelemetry));

function initializeAnimations(): void {
  if (animations.length > 0 || !root.value) return;
  const nodes = Array.from(root.value.querySelectorAll<HTMLElement>('[data-telemetry-node]'));
  animations = nodes.map((node, index) => animate(node, {
    properties: {
      transform: {
        values: ['translate(-50%, -50%) scale(0.7)', 'translate(-50%, -50%) scale(1.18)'],
        duration: 1050 + (index % 3) * 240,
        easing: 'easeInOutCubic',
        repeat: Infinity,
        yoyo: true,
      },
      opacity: {
        values: [0.35, 1],
        duration: 850 + (index % 2) * 180,
        easing: 'easeInOutQuad',
        repeat: Infinity,
        yoyo: true,
      },
    },
    delay: nodePositions[index]?.delay ?? 0,
  }));
}

function syncPlayback(): void {
  const canPlay = live.value;
  if (canPlay) initializeAnimations();
  if (visible.value && documentVisible.value && !prefersReducedMotion.value && !paused.value) startObserving();
  else stopObserving();
  for (const animation of animations) {
    if (canPlay && animation.state$.value !== 'running') animation.play();
    else if (!canPlay && animation.state$.value === 'running') animation.pause();
  }
}

function handleMotionPreference(event: MediaQueryListEvent): void {
  prefersReducedMotion.value = event.matches;
  syncPlayback();
}

function handleVisibilityChange(): void {
  documentVisible.value = document.visibilityState === 'visible';
  syncPlayback();
}

watch(() => props.motionEnabled, syncPlayback);

onMounted(() => {
  const element = root.value;
  if (!element) return;
  if (deltaTrace.value) traceSubscription = bindSvgAttributes(deltaTrace.value, traceAttributes$);

  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  prefersReducedMotion.value = motionQuery.matches;
  motionQuery.addEventListener('change', handleMotionPreference);
  document.addEventListener('visibilitychange', handleVisibilityChange);

  if (typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver((entries) => {
      visible.value = entries.some((entry) => entry.isIntersecting);
      syncPlayback();
    }, { rootMargin: '120px 0px', threshold: 0.08 });
    observer.observe(element);
  } else {
    visible.value = true;
    syncPlayback();
  }
});

onBeforeUnmount(() => {
  stopObserving();
  traceSubscription?.unsubscribe();
  traceSubscription = null;
  traceAttributes$.complete();
  observer?.disconnect();
  motionQuery?.removeEventListener('change', handleMotionPreference);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  for (const animation of animations) animation.dispose();
  animations = [];
});
</script>

<template>
  <section ref="root" class="telemetry-stage" :class="{ 'is-motion-active': live }" aria-labelledby="telemetry-stage-title">
    <header class="telemetry-stage__header">
      <h2 id="telemetry-stage-title"><span class="telemetry-stage__live-dot" aria-hidden="true" /> {{ copy.staticText.telemetrySTAGE }} <span aria-hidden="true">//</span> {{ copy.staticText.reactiveVECTORGRAPH }}</h2>
      <div class="telemetry-stage__meta" :aria-label="copy.staticText.illustrativeMotionPipelineAriaLabel">
        <span><b>{{ copy.staticText.input }}</b> {{ copy.staticText.value }}</span>
        <span><b>{{ copy.staticText.model }}</b> {{ copy.staticText.spring }}</span>
        <span><b>{{ copy.staticText.output }}</b> {{ copy.staticText.render }}</span>
        <span class="telemetry-stage__node-count">{{ copy.staticText.nodes06 }}</span>
      </div>
    </header>

    <div class="telemetry-stage__canvas" role="img" :aria-label="copy.staticText.animatedVectorPipelineAriaLabel">
      <div class="telemetry-stage__grid" aria-hidden="true" />
      <svg class="telemetry-stage__traces" viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="telemetry-violet" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stop-color="#8f72ff" stop-opacity="0" />
            <stop offset="0.42" stop-color="#a78bfa" stop-opacity="0.8" />
            <stop offset="1" stop-color="#a78bfa" stop-opacity="0.05" />
          </linearGradient>
          <linearGradient id="telemetry-cyan" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stop-color="#14c8dd" stop-opacity="0.05" />
            <stop offset="0.55" stop-color="#14c8dd" stop-opacity="0.82" />
            <stop offset="1" stop-color="#14c8dd" stop-opacity="0" />
          </linearGradient>
        </defs>
        <path class="telemetry-stage__trace telemetry-stage__trace--violet" d="M0 166 C95 166 104 122 188 137 S300 212 392 161 S510 108 592 146 S720 205 804 157 S922 125 1000 163" />
        <path class="telemetry-stage__trace telemetry-stage__trace--cyan" d="M0 142 C103 196 140 212 224 164 S340 84 424 146 S548 215 628 163 S766 91 850 147 S946 197 1000 145" />
        <path ref="deltaTrace" class="telemetry-stage__trace telemetry-stage__trace--delta" d="M0 282 L1000 282" />
        <path class="telemetry-stage__trace telemetry-stage__trace--dashed" d="M0 151 C116 88 173 106 267 161 S420 235 507 162 S670 86 756 151 S897 225 1000 147" />
      </svg>

      <span
        v-for="(node, index) in nodePositions"
        :key="index"
        class="telemetry-stage__node"
        :class="`telemetry-stage__node--${index + 1}`"
        :style="{ '--node-x': node.x, '--node-y': node.y }"
        data-telemetry-node
        aria-hidden="true"
      />

      <div class="telemetry-stage__pipeline" aria-hidden="true">
        <span class="telemetry-stage__pipeline-step">{{ copy.staticText.value }}</span>
        <i />
        <span class="telemetry-stage__pipeline-step">{{ copy.staticText.spring2 }}</span>
        <i />
        <span class="telemetry-stage__pipeline-step">{{ copy.staticText.frameCoordination }}</span>
        <i />
        <span class="telemetry-stage__pipeline-step telemetry-stage__pipeline-step--active">{{ copy.staticText.render }}</span>
      </div>

      <p class="telemetry-stage__readout"><span>{{ copy.staticText.flow }}</span> {{ copy.staticText.observableMotionOutput }}</p>
    </div>

    <footer class="telemetry-stage__stats">
      <dl class="telemetry-stage__stat-list">
        <div><dt>{{ copy.staticText.subscribers }}</dt><dd>{{ readout ? readout.subscribers : '–' }}</dd></div>
        <div><dt>{{ copy.staticText.pendingReadWrite }}</dt><dd>{{ readout ? `${readout.pendingReads} / ${readout.pendingWrites}` : '–' }}</dd></div>
        <div><dt>{{ copy.staticText.frameWork }}</dt><dd>{{ readout ? `${readout.workMs.toFixed(2)} ms` : '–' }}</dd></div>
        <div><dt>{{ copy.staticText.frameDelta }}</dt><dd data-telemetry-frame>{{ frameLabel }}</dd></div>
      </dl>
      <button v-if="!prefersReducedMotion" class="telemetry-stage__pause" type="button" :aria-pressed="paused" @click="togglePaused">
        {{ pauseLabel }}
      </button>
    </footer>
  </section>
</template>

<style scoped lang="scss" src="../styles/components/landing-telemetry-stage.scss"></style>
