<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { frameCoordinator } from '@lib';
import { resizeCanvas } from '@lib/canvas';
import type { Subscription } from 'rxjs';
import { createSteeringSwarm, drawSteeringSwarm, stepSteeringSwarm, type SteeringSwarmSimulation } from '@demos/canvas';
import { readCanvasPalette } from '../motion/palette';

/**
 * Hero tier 2: a flow-field canvas. The swarm follows the field, is nudged by the pointer, and its target drifts with
 * the page scroll. Agent count follows the governor tier, and the bitmap is capped at a pixel ratio of 1.5.
 */
const props = defineProps<{ running: boolean; tier: number }>();
const emit = defineEmits<{ agents: [count: number] }>();

const PIXEL_RATIO_CAP = 1.5;
const canvas = ref<HTMLCanvasElement | null>(null);
let simulation: SteeringSwarmSimulation | null = null;
let context: CanvasRenderingContext2D | null = null;
let width = 0;
let height = 0;
let subscription: Subscription | null = null;
let resizeObserver: ResizeObserver | null = null;
let pointer: { x: number; y: number } | null = null;
let lastAt = 0;

const agentsFor = (tier: number): number => (tier >= 3 ? 110 : 60);

function build(): void {
  if (!canvas.value) return;
  const result = resizeCanvas(canvas.value, { pixelRatio: Math.min(window.devicePixelRatio || 1, PIXEL_RATIO_CAP) });
  context = result.context;
  width = result.width;
  height = result.height;
  if (width < 2 || height < 2) return;
  const count = agentsFor(props.tier);
  simulation = createSteeringSwarm(width, height, count);
  emit('agents', count);
}

function frame(now: number): void {
  if (!simulation || !context) return;
  const deltaSeconds = lastAt === 0 ? 1 / 60 : Math.min(0.04, Math.max(0.001, (now - lastAt) / 1000));
  lastAt = now;
  const scroll = Math.min(1, window.scrollY / Math.max(1, window.innerHeight));
  const target = pointer ?? { x: width * 0.5, y: height * (0.5 + scroll * 0.2) };
  stepSteeringSwarm(simulation, deltaSeconds, { mode: 'flow', target, maxSpeed: 58, maxForce: 52, targetInfluence: pointer ? 0.3 : 0 });
  const palette = readCanvasPalette();
  drawSteeringSwarm(context, simulation, {
    showField: false,
    agentColor: palette.cyan,
    accentColor: palette.violet,
    linkColor: palette.cyan,
  });
}

function sync(): void {
  const shouldRun = props.running && simulation !== null;
  if (shouldRun && !subscription) {
    lastAt = 0;
    subscription = frameCoordinator.frames$.subscribe((tick) => frame(tick.timestamp));
  } else if (!shouldRun && subscription) {
    subscription.unsubscribe();
    subscription = null;
  }
}

function onPointer(event: PointerEvent): void {
  const box = canvas.value?.getBoundingClientRect();
  if (!box) return;
  pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
}

onMounted(() => {
  build();
  sync();
  window.addEventListener('pointermove', onPointer, { passive: true });
  if (canvas.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => build());
    resizeObserver.observe(canvas.value);
  }
});
watch(() => props.running, sync);
watch(() => props.tier, () => { build(); });
onBeforeUnmount(() => {
  window.removeEventListener('pointermove', onPointer);
  resizeObserver?.disconnect();
  subscription?.unsubscribe();
  subscription = null;
  simulation = null;
});
</script>

<template>
  <canvas ref="canvas" class="hero-tier-2" />
</template>

<style scoped lang="scss">
.hero-tier-2 { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.42; }
</style>
