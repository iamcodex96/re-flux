<script setup lang="ts">
import { vAuModel } from '../../../aurora/vAuModel';
import { useAppStore } from '../../../stores/app';
import { ref, shallowRef, watchEffect, onBeforeUnmount , computed} from 'vue';
import { Tween, type AnimationState } from '@lib';
import LabeledSlider from '../../LabeledSlider.vue';
import MetricTile from '../../MetricTile.vue';
import CodeBlock, { type ScrubParam } from '../../CodeBlock.vue';
import { useMotionSource } from '../../../motion/useMotionSource';

useMotionSource({ primitive: 'Tween', label: 'Tween values playground' });


const appStore = useAppStore();
const copy = computed(() => appStore.app.view.motionPanelTween);
const tweenFrom = ref(0);
const tweenTo = ref(100);
const tweenDuration = ref(1000);
const tweenValue = ref(0);
const tweenProgress = ref(0);
const tweenState = ref<AnimationState>('idle');
const tween = shallowRef(createTween());

function createTween(): Tween<number> {
  return new Tween({ from: tweenFrom.value, to: tweenTo.value, duration: tweenDuration.value, easing: 'easeOutCubic' });
}

watchEffect((onCleanup) => {
  const current = tween.value;
  const subscriptions = [
    current.value$.subscribe((value) => { tweenValue.value = value; }),
    current.progress$.subscribe((value) => { tweenProgress.value = value; }),
    current.state$.subscribe((value) => { tweenState.value = value; }),
  ];
  onCleanup(() => subscriptions.forEach((subscription) => subscription.unsubscribe()));
});

const tweenParams = computed<Record<string, ScrubParam>>(() => ({
  from: { value: tweenFrom.value, initial: 0, min: -1000, max: 1000, step: 1, label: 'from' },
  to: { value: tweenTo.value, initial: 100, min: -1000, max: 1000, step: 1, label: 'to' },
  duration: { value: tweenDuration.value, initial: 1000, min: 100, max: 10000, step: 50, label: 'duration' },
}));
function scrubTween(name: string, value: number): void {
  if (name === 'from') tweenFrom.value = value;
  else if (name === 'to') tweenTo.value = value;
  else tweenDuration.value = value;
  applyTweenOptions();
}
function resetTween(): void {
  tweenFrom.value = 0;
  tweenTo.value = 100;
  tweenDuration.value = 1000;
  applyTweenOptions();
}
function applyTweenOptions(): void {
  tween.value.stop();
  tween.value = createTween();
}
function seekTween(value: number | number[]): void {
  const progress = Array.isArray(value) ? (value[0] ?? 0) : value;
  tween.value.seek(progress * Math.max(1, tween.value.duration));
}
function playTween(): void { tween.value.play(); }
function pauseTween(): void { tween.value.pause(); }
function restartTween(): void { tween.value.restart(); }
function stopTween(): void { tween.value.stop(); }
const tweenCode = `import { Tween } from '@re-code/flux';

const tween = new Tween({ from: {{from}}, to: {{to}}, duration: {{duration}} });
tween.value$.subscribe((value) => render(value));
tween.play();
await tween;`;
onBeforeUnmount(() => {
   
  tween.value.stop();
});
</script>

<template>
  <div class="motion-playground-card"><au-card variant="outlined" padding="none">
    <div class="rx-card__title p-4">
      <div class="text-overline text-primary">{{ copy.staticText.text01VALUESTREAM }}</div>
      <h2 class="text-h6 m-0">{{ copy.staticText.tweenNumber }}</h2>
      <p class="text-body-2 text-medium-emphasis mt-2 mb-0">{{ copy.staticText.aTypedValueAnimationCanFeedAec8ffb }}</p>
    </div>
    <hr class="rx-divider" />
    <div class="rx-card__body p-4 p-md-5">
      <div class="rx-grid rx-grid--dense">
        <div class="rx-col" style="--rx-col-span: 4"><au-input type="number" :label="copy.staticText.from" v-au-model="[tweenFrom, (next: unknown) => (tweenFrom = Number(next))]" /></div>
        <div class="rx-col" style="--rx-col-span: 4"><au-input type="number" :label="copy.staticText.to" v-au-model="[tweenTo, (next: unknown) => (tweenTo = Number(next))]" /></div>
        <div class="rx-col" style="--rx-col-span: 4"><au-input type="number" :label="copy.staticText.durationMs" v-au-model="[tweenDuration, (next: unknown) => (tweenDuration = Number(next))]" /></div>
      </div>
      <div class="mt-4 mb-5"><au-button variant="secondary" @click="applyTweenOptions"><au-icon icon="check" decorative /> {{ copy.staticText.applyValues }}</au-button></div>

      <div class="value-stage mb-5">
        <div class="value-stage__track">
          <div class="value-stage__object" :style="{ left: `${Math.min(100, Math.max(0, tweenProgress * 100))}%` }">{{ Math.round(tweenValue) }}</div>
        </div>
        <div class="value-stage__axis"><span>{{ tweenFrom }}</span><span>{{ tweenTo }}</span></div>
      </div>

      <div class="rx-grid rx-grid--dense mb-4">
        <div class="rx-col" style="--rx-col-span: 4"><MetricTile :label="copy.staticText.value" :value="tweenValue.toFixed(2)" /></div>
        <div class="rx-col" style="--rx-col-span: 4"><MetricTile :label="copy.staticText.progress" :value="`${Math.round(tweenProgress * 100)}%`" /></div>
        <div class="rx-col" style="--rx-col-span: 4"><MetricTile :label="copy.staticText.state" :value="tweenState" /></div>
      </div>
      <progress class="rx-progress mb-4" :value="tweenProgress * 100" max="100" :aria-label="copy.staticText.tweenProgress" :aria-valuetext="copy.staticText.percentAriaValueText.replace('{percent}', String(Math.round(tweenProgress * 100)))"></progress>
      <LabeledSlider :model-value="tweenProgress" :label="copy.staticText.seekTweenProgress" :min="0" :max="1" :step="0.01" class="mb-4" @update:model-value="seekTween" />
      <div class="d-flex flex-wrap gap-2">
        <au-button variant="primary" @click="playTween"><au-icon icon="play" decorative /> {{ copy.staticText.play }}</au-button>
        <au-button variant="secondary" @click="pauseTween"><au-icon icon="pause" decorative /> {{ copy.staticText.pause }}</au-button>
        <au-button variant="secondary" @click="restartTween"><au-icon icon="rotate-ccw" decorative /> {{ copy.staticText.restart }}</au-button>
        <au-button variant="secondary" @click="stopTween"><au-icon icon="square" decorative /> {{ copy.staticText.stop }}</au-button>
      </div>
      <div class="rx-accordion mt-5">
        <details class="rx-accordion__item"><summary class="rx-accordion__title">{{ copy.staticText.viewTheTypeScript }}</summary><div class="rx-accordion__content">
          <div class="rx-accordion__text"><CodeBlock :template="tweenCode" :params="tweenParams" :label="copy.staticText.tweenNumber" @change="scrubTween" @reset="resetTween" /></div>
        </div></details>
      </div>
    </div>
  </au-card></div>

</template>
