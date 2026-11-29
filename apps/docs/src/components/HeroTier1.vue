<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { RetargetableMotion } from '@lib';
import { springPresets } from '../motion/tokens';
import { useMotionSource } from '../motion/useMotionSource';

/** Hero tier 1: an SVG layer whose nodes drift towards the pointer through a spring (position and velocity carry over). */
const props = defineProps<{ running: boolean }>();
useMotionSource({ primitive: 'RetargetableMotion', label: 'Hero pointer spring (tier 1)' });

const x = ref(0);
const y = ref(0);
let motionX: RetargetableMotion | null = null;
let motionY: RetargetableMotion | null = null;
const subscriptions: Array<{ unsubscribe(): void }> = [];

function onPointer(event: PointerEvent): void {
  if (!props.running) return;
  motionX?.to((event.clientX / window.innerWidth - 0.5) * 2);
  motionY?.to((event.clientY / window.innerHeight - 0.5) * 2);
}

onMounted(() => {
  const options = { initialValue: 0, ...springPresets.gentle };
  motionX = new RetargetableMotion(options);
  motionY = new RetargetableMotion(options);
  subscriptions.push(motionX.value$.subscribe((value) => { x.value = value; }), motionY.value$.subscribe((value) => { y.value = value; }));
  window.addEventListener('pointermove', onPointer, { passive: true });
});
watch(() => props.running, (running) => {
  if (!running) {
    motionX?.pause();
    motionY?.pause();
  } else {
    motionX?.resume();
    motionY?.resume();
  }
});
onBeforeUnmount(() => {
  window.removeEventListener('pointermove', onPointer);
  for (const subscription of subscriptions) subscription.unsubscribe();
  motionX?.dispose();
  motionY?.dispose();
});
</script>

<template>
  <svg class="hero-tier-1" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice">
    <g :style="{ transform: `translate(${x * 26}px, ${y * 16}px)` }">
      <circle cx="300" cy="220" r="46" fill="var(--rx-viz-cyan)" fill-opacity="0.08" />
      <circle cx="900" cy="180" r="62" fill="var(--rx-viz-violet)" fill-opacity="0.09" />
    </g>
    <g :style="{ transform: `translate(${x * -38}px, ${y * -24}px)` }">
      <circle cx="640" cy="430" r="80" fill="var(--rx-viz-cyan)" fill-opacity="0.06" />
      <circle cx="1040" cy="440" r="34" fill="var(--rx-viz-fuchsia)" fill-opacity="0.08" />
    </g>
  </svg>
</template>

<style scoped lang="scss">
.hero-tier-1 { position: absolute; inset: 0; width: 100%; height: 100%; }
</style>
