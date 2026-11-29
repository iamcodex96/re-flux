<script setup lang="ts">
import { vAuModel } from '../aurora/vAuModel';
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue';
import { Animation, Easings, resolveEasing, type EasingName } from '@lib';
import EasingCurve from '../components/EasingCurve.vue';
import { useAppStore } from '../stores/app';

const appStore = useAppStore();
const copy = computed(() => appStore.app.view.easingsPlayground);

const selected = ref<EasingName>('easeOutBounce');
const progress = ref(0);
const eased = ref(0);
const isRunning = ref(false);
const names = Object.keys(Easings) as EasingName[];
const runnerStyle = computed(() => ({ left: `${Math.max(0, Math.min(1, eased.value)) * 100}%` }));
let animation = shallowRef<Animation>(createAnimation());

function createAnimation(): Animation {
  return new Animation({
    duration: 1600,
    easing: selected.value,
    onUpdate: (_progress, easedProgress) => {
      progress.value = _progress;
      eased.value = easedProgress;
    },
    onComplete: () => { isRunning.value = false; },
    onPause: () => { isRunning.value = false; },
    onResume: () => { isRunning.value = true; },
  });
}
function applyEasing(): void {
  animation.value.stop();
  progress.value = 0;
  eased.value = 0;
  animation.value = createAnimation();
  isRunning.value = false;
}
function play(): void { animation.value.play(); isRunning.value = true; }
function pause(): void { animation.value.pause(); isRunning.value = false; }
function restart(): void { animation.value.restart(); isRunning.value = true; }
function stop(): void { animation.value.stop(); progress.value = 0; eased.value = 0; isRunning.value = false; }
const sampleValues = computed(() => [0, 0.25, 0.5, 0.75, 1].map((t) => ({ t, value: resolveEasing(selected.value)(t) })));
onBeforeUnmount(() => {
  animation.value.stop();
});
</script>

<template>
  <div class="playground-route playground-route--easings">
<div class="rx-grid" style="align-items: start">
      <div class="rx-col" style="--rx-col-span: 12; --rx-col-md: 7">
        <div class="h-100"><au-card variant="outlined" padding="none">
          <div class="rx-card__title d-flex align-center justify-space-between pa-4"><div><div class="text-overline text-primary">{{ copy.staticText.easingCurve }}</div><h2 class="text-h6 ma-0">{{ selected }}</h2></div><au-badge variant="soft" color="neutral" size="small" pill>{{ copy.staticText.tEasingT }}</au-badge></div>
          <hr class="rx-divider" />
          <div class="rx-card__body pa-4 pa-md-5">
            <div class="curve-wrap"><EasingCurve :easing="resolveEasing(selected)" :label="copy.staticText.easingCurveLabel.replace('{name}', selected)" :progress="progress" /></div>
            <div class="docs-table docs-table--compact mt-5"><table class="docs-table__table"><thead><tr><th>{{ copy.staticText.timeT }}</th><th>{{ copy.staticText.output }}</th></tr></thead><tbody><tr v-for="sample in sampleValues" :key="sample.t"><td><code>{{ sample.t.toFixed(2) }}</code></td><td><code>{{ sample.value.toFixed(3) }}</code></td></tr></tbody></table></div>
          </div>
        </au-card></div>
      </div>
      <div class="rx-col" style="--rx-col-span: 12; --rx-col-md: 5">
        <au-card variant="outlined" padding="none">
          <div class="rx-card__title pa-4"><div><div class="text-overline text-primary">{{ copy.staticText.interpolation }}</div><h2 class="text-h6 ma-0">{{ copy.staticText.tryAnEasing }}</h2></div></div>
          <hr class="rx-divider" />
          <div class="rx-card__body pa-4">
            <div class="mb-6"><au-select :label="copy.staticText.easingFunction" v-au-model.change="[selected, (next: unknown) => { selected = next as typeof selected; applyEasing(); }]"><option v-for="name in names" :key="name" :value="name">{{ name }}</option></au-select></div>
            <div class="easing-stage mb-5"><span class="track-start">0</span><span class="track-end">1</span><div class="easing-track"><div class="easing-runner" :style="runnerStyle"><span>{{ copy.staticText.rx }}</span></div></div></div>
            <div class="rx-grid rx-grid--dense mb-5"><div class="rx-col" style="--rx-col-span: 4"><div class="rx-sheet pa-3"><div class="text-overline text-medium-emphasis">{{ copy.staticText.time }}</div><div class="text-h6">{{ progress.toFixed(2) }}</div></div></div><div class="rx-col" style="--rx-col-span: 4"><div class="rx-sheet pa-3"><div class="text-overline text-medium-emphasis">{{ copy.staticText.value }}</div><div class="text-h6">{{ eased.toFixed(3) }}</div></div></div><div class="rx-col" style="--rx-col-span: 4"><div class="rx-sheet pa-3"><div class="text-overline text-medium-emphasis">{{ copy.staticText.state }}</div><div class="text-body-2 font-weight-bold text-truncate">{{ isRunning ? copy.staticText.running : (progress >= 1 ? copy.staticText.completed : copy.staticText.idle) }}</div></div></div></div>
            <div class="d-flex flex-wrap ga-2"><au-button variant="primary" @click="play"><au-icon icon="play" decorative /> {{ copy.staticText.play }}</au-button><au-button variant="secondary" @click="pause"><au-icon icon="pause" decorative /> {{ copy.staticText.pause }}</au-button><au-button variant="secondary" @click="stop"><au-icon icon="square" decorative /> {{ copy.staticText.stop }}</au-button><au-button variant="secondary" @click="restart"><au-icon icon="rotate-ccw" decorative /> {{ copy.staticText.restart }}</au-button></div>
          </div>
        </au-card>
      </div>
    </div>
  </div>
</template>
