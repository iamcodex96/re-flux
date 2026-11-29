<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue';
import { getSiteMotion } from '../motion/siteMotion';
import { useQuality } from '../motion/useQuality';

/**
 * The Home hero's render ladder (DESIGN-011). The controller picks one renderer from the quality governor:
 * tier 0 is a static inline-SVG poster (the prerendered composition, always in the markup), tier 1 adds an SVG layer
 * that follows the pointer through a spring, and tier 2 is a flow-field canvas. Tiers 1 and 2 are separate chunks that
 * load after the first idle callback, so the poster is what first paint and the LCP see. Tier 3 (three.js) is reserved.
 */
const HeroTier1 = defineAsyncComponent(() => import('./HeroTier1.vue'));
const HeroTier2 = defineAsyncComponent(() => import('./HeroTier2.vue'));

const site = getSiteMotion();
const quality = useQuality(site);
const root = ref<HTMLElement | null>(null);
const onScreen = ref(true);
const idleReady = ref(false);
const agents = ref(0);

type IdleWindow = Window & {
  requestIdleCallback?: (callback: () => void, options?: { timeout?: number }) => number;
  cancelIdleCallback?: (handle: number) => void;
};
let idleHandle: number | null = null;
let idleTimeout: number | null = null;
let observer: IntersectionObserver | null = null;

/** Hidden tabs and reduced motion keep the poster; otherwise the governor tier picks the renderer. */
const heroTier = computed<0 | 1 | 2>(() => {
  if (!idleReady.value) return 0;
  if (quality.preferences.snapshot.reducedMotion) return 0;
  if (quality.tier.value <= 1) return 1;
  return 2;
});
const running = computed(() => onScreen.value && quality.preferences.snapshot.visible);

onMounted(() => {
  const idleWindow = window as IdleWindow;
  if (typeof idleWindow.requestIdleCallback === 'function') {
    idleHandle = idleWindow.requestIdleCallback(() => { idleReady.value = true; }, { timeout: 1800 });
  } else {
    idleTimeout = window.setTimeout(() => { idleReady.value = true; }, 900);
  }
  if (root.value && typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver((entries) => { onScreen.value = Boolean(entries[0]?.isIntersecting); }, { threshold: 0.01 });
    observer.observe(root.value);
  }
});
onBeforeUnmount(() => {
  if (idleHandle !== null) (window as IdleWindow).cancelIdleCallback?.(idleHandle);
  if (idleTimeout !== null) window.clearTimeout(idleTimeout);
  observer?.disconnect();
});
</script>

<template>
  <div ref="root" class="hero-scene" :data-tier="heroTier" :data-agents="heroTier === 2 ? agents : 0" aria-hidden="true">
    <div class="hero-scene__backdrop" />
    <svg class="hero-scene__poster" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice">
      <path d="M0 330 C180 210 300 450 480 330 S780 170 960 320 S1130 400 1200 300" fill="none" stroke="var(--rx-viz-cyan)" stroke-opacity="0.34" stroke-width="2" />
      <path d="M0 270 C200 380 330 190 520 290 S800 430 980 270 S1140 220 1200 260" fill="none" stroke="var(--rx-viz-violet)" stroke-opacity="0.3" stroke-width="2" />
      <path d="M0 400 C160 330 320 330 500 410 S820 330 1000 400 S1140 420 1200 380" fill="none" stroke="var(--rx-viz-cyan)" stroke-opacity="0.16" stroke-width="1.5" />
      <circle cx="480" cy="330" r="5" fill="var(--rx-viz-cyan)" fill-opacity="0.7" />
      <circle cx="960" cy="320" r="5" fill="var(--rx-viz-violet)" fill-opacity="0.7" />
    </svg>
    <HeroTier1 v-if="heroTier === 1" :running="running" />
    <HeroTier2 v-else-if="heroTier === 2" :running="running" :tier="quality.tier.value" @agents="agents = $event" />
  </div>
</template>

<style scoped lang="scss">
.hero-scene {
  position: absolute;
  inset: 0;
  z-index: var(--rx-z-base);
  overflow: hidden;
  pointer-events: none;

  &__backdrop {
    position: absolute;
    inset: 0;
    background:
      radial-gradient(ellipse at 27% 38%, rgba(var(--rx-color-glow-cyan-rgb), 0.34), transparent 42%),
      radial-gradient(ellipse at 72% 28%, rgba(var(--rx-color-glow-violet-rgb), 0.31), transparent 44%),
      radial-gradient(ellipse at 54% 76%, rgba(var(--rx-color-glow-cyan-rgb), 0.2), transparent 42%),
      var(--rx-color-canvas-night-deep);
  }

  &__poster { position: absolute; inset: 0; width: 100%; height: 100%; }
}
</style>
