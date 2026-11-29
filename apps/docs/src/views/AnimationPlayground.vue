<script setup lang="ts">
import { vAuModel } from '../aurora/vAuModel';
import LabeledSlider from '../components/LabeledSlider.vue';
import { computed, onBeforeUnmount, ref, shallowRef, watchEffect } from 'vue';
import { Animation, Easings, type EasingName } from '@lib';
import MetricTile from '../components/MetricTile.vue';
import EventLog from '../components/EventLog.vue';
import { useAppStore } from '../stores/app';

const appStore = useAppStore();
const copy = computed(() => appStore.app.view.animationPlayground);

const duration = ref(1200);
const delay = ref(0);
const repeatCount = ref(1);
const infinite = ref(false);
const yoyo = ref(true);
const easingName = ref<EasingName>('easeOutCubic');
const progress = ref(0);
const easedProgress = ref(0);
const state = ref('idle');
const logs = ref<string[]>([]);
const timeOrigin = Date.now();

function log(message: string): void {
  const elapsed = String(Date.now() - timeOrigin).padStart(5, '0');
  logs.value.unshift(`${elapsed} ms  ${message}`);
  logs.value = logs.value.slice(0, 24);
}

function createAnimation(): Animation {
  return new Animation({
    duration: duration.value,
    delay: delay.value,
    repeat: infinite.value ? Infinity : repeatCount.value,
    yoyo: yoyo.value,
    easing: easingName.value,
    onStart: () => log(copy.value.staticText.onStartEvent),
    onUpdate: (_raw, eased) => { easedProgress.value = eased; },
    onComplete: () => log(copy.value.staticText.onCompleteEvent),
    onPause: () => log(copy.value.staticText.onPauseEvent),
    onResume: () => log(copy.value.staticText.onResumeEvent),
    onStop: () => log(copy.value.staticText.onStopEvent),
  });
}

const animation = shallowRef<Animation>(createAnimation());
watchEffect((onCleanup) => {
  const current = animation.value;
  const progressSub = current.progress$.subscribe((value) => { progress.value = value; });
  const stateSub = current.state$.subscribe((value) => { state.value = value; });
  onCleanup(() => { progressSub.unsubscribe(); stateSub.unsubscribe(); });
});

const boxStyle = computed(() => ({
  left: `${Math.min(1, Math.max(0, easedProgress.value)) * 100}%`,
  transform: `translateX(-50%) rotate(${easedProgress.value * 180}deg) scale(${0.72 + easedProgress.value * 0.28})`,
  opacity: String(0.35 + Math.min(1, Math.max(0, easedProgress.value)) * 0.65),
}));
const easingNames = Object.keys(Easings) as EasingName[];
const progressPercent = computed(() => `${Math.round(progress.value * 100)}%`);
const stateLabels: Record<string, string> = { idle: copy.value.staticText.idle, running: copy.value.staticText.running, paused: copy.value.staticText.paused, completed: copy.value.staticText.completed, stopped: copy.value.staticText.stopped };
const stateLabel = computed(() => stateLabels[state.value] ?? state.value);

function seekFromInput(value: number | number[]): void {
  const normalized = Array.isArray(value) ? (value[0] ?? 0) : value;
  animation.value.seek(normalized * Math.max(animation.value.duration, 1));
}
function playAnimation(): void { animation.value.play(); }
function pauseAnimation(): void { animation.value.pause(); }
function stopAnimation(): void { animation.value.stop(); }
function restartAnimation(): void { animation.value.restart(); }

function applyOptions(): void {
  animation.value.stop();
  animation.value = createAnimation();
  easedProgress.value = 0;
  logs.value = [];
  log(copy.value.staticText.createdNewInstanceWithCurrentOptions);
}

async function playAndWait(): Promise<void> {
  const current = animation.value;
  current.play();
  log(copy.value.staticText.awaitAnimation);
  try {
    await current;
    log(copy.value.staticText.awaitResolved);
  } catch (error: unknown) {
    log(`await rejected: ${error instanceof Error ? error.message : String(error)}`);
  }
}

onBeforeUnmount(() => { animation.value.stop(); });
</script>

<template>
  <div class="playground-route playground-route--animation">
<div class="rx-grid" style="align-items: start">
      <div class="rx-col" style="--rx-col-span: 12; --rx-col-md: 4; --rx-col-lg: 3">
        <au-card variant="outlined" padding="none">
          <div class="rx-card__title d-flex align-center justify-space-between ga-3 pa-4">
            <div><div class="text-overline text-primary">{{ copy.staticText.configuration }}</div><h2 class="text-h6 ma-0">{{ copy.staticText.options }}</h2></div>
            <au-badge variant="soft" color="neutral" size="small" pill>{{ copy.staticText.constructor }}</au-badge>
          </div>
          <hr class="rx-divider" />
          <div class="rx-card__body pa-4">
            <div class="mb-5">
              <div class="d-flex justify-end mb-1"><au-badge variant="soft" color="primary" size="small" pill>{{ duration }} ms</au-badge></div>
              <LabeledSlider :label="copy.staticText.durationMilliseconds" v-model="duration" :min="150" :max="3000" :step="50" />
            </div>
            <div class="mb-5">
              <div class="d-flex justify-end mb-1"><au-badge variant="soft" color="primary" size="small" pill>{{ delay }} ms</au-badge></div>
              <LabeledSlider :label="copy.staticText.delayMilliseconds" v-model="delay" :min="0" :max="1500" :step="50" />
            </div>
            <div class="mb-5">
              <div class="d-flex justify-end mb-1"><au-badge variant="soft" color="primary" size="small" pill>{{ infinite ? '∞' : repeatCount }}</au-badge></div>
              <LabeledSlider :label="copy.staticText.repeatCount" v-model="repeatCount" :min="0" :max="5" :step="1" :disabled="infinite" />
            </div>
            <div class="mb-2"><au-select :label="copy.staticText.easing" v-au-model.change="[easingName, (next: unknown) => (easingName = next as typeof easingName)]"><option v-for="name in easingNames" :key="name" :value="name">{{ name }}</option></au-select></div>
            <div class="mb-2"><au-switch :label="copy.staticText.repeatForever" v-au-model:checked="[infinite, (next: unknown) => (infinite = next === true)]" /></div>
            <au-switch :label="copy.staticText.yoyoAlternateDirection" v-au-model:checked="[yoyo, (next: unknown) => (yoyo = next === true)]" />
          </div>
          <hr class="rx-divider" />
          <div class="rx-card__actions d-flex flex-column align-stretch pa-4 ga-2">
            <div class="rx-block-button"><au-button variant="primary" @click="applyOptions">{{ copy.staticText.applyOptions }} <au-icon icon="refresh-cw" decorative /></au-button></div>
            <p class="text-caption text-medium-emphasis mb-0">{{ copy.staticText.constructorOptionsAreImmutableApplyingStopsAndReplacesTheActiveInstance }}</p>
          </div>
        </au-card>
      </div>

      <div class="rx-col" style="--rx-col-span: 12; --rx-col-md: 8; --rx-col-lg: 9">
        <au-card variant="outlined" padding="none">
          <div class="rx-card__title d-flex flex-wrap align-center justify-space-between ga-3 pa-4">
            <div><div class="text-overline text-primary">{{ copy.staticText.livePreview }}</div><h2 class="text-h6 ma-0">{{ copy.staticText.motionStage }}</h2></div>
            <au-badge variant="soft" :color="state === 'running' ? 'success' : state === 'paused' ? 'warning' : state === 'completed' ? 'secondary' : 'neutral'" size="small" pill role="status" aria-live="polite">{{ stateLabel }}</au-badge>
          </div>
          <hr class="rx-divider" />
          <div class="rx-card__body pa-4 pa-md-5">
            <div class="motion-stage">
              <div class="stage-track"><span class="track-start">0</span><span class="track-end">100%</span></div>
              <div class="motion-box-track"><div class="motion-box" :style="boxStyle"><span>{{ copy.staticText.rx }}</span></div></div>
              <div class="stage-caption">{{ copy.staticText.translatexRotateOpacity }}</div>
            </div>
            <div class="rx-grid rx-grid--dense my-4">
              <div class="rx-col" style="--rx-col-span: 4"><MetricTile :label="copy.staticText.progress" :value="progressPercent" /></div>
              <div class="rx-col" style="--rx-col-span: 4"><MetricTile :label="copy.staticText.eased" :value="easedProgress.toFixed(3)" /></div>
              <div class="rx-col" style="--rx-col-span: 4"><MetricTile :label="copy.staticText.state" :value="stateLabel" /></div>
            </div>
            <progress class="rx-progress mb-5" :value="progress * 100" max="100" :aria-label="copy.staticText.animationProgress" :aria-valuetext="progressPercent"></progress>
            <div class="d-flex flex-wrap ga-2 mb-5">
              <au-button variant="primary" @click="playAnimation"><au-icon icon="play" decorative /> {{ copy.staticText.play }}</au-button>
              <au-button variant="secondary" @click="pauseAnimation"><au-icon icon="pause" decorative /> {{ copy.staticText.pause }}</au-button>
              <au-button variant="secondary" @click="stopAnimation"><au-icon icon="square" decorative /> {{ copy.staticText.stop }}</au-button>
              <au-button variant="secondary" @click="restartAnimation"><au-icon icon="rotate-ccw" decorative /> {{ copy.staticText.restart }}</au-button>
            </div>
            <div class="mb-5">
              <div class="d-flex justify-space-between text-body-2 mb-2"><span>{{ copy.staticText.seek }}</span><span class="font-weight-medium">{{ progressPercent }}</span></div>
              <LabeledSlider :label="copy.staticText.seekAnimationProgress" :model-value="progress" :min="0" :max="1" :step="0.01" @update:model-value="seekFromInput" />
            </div>
            <au-button variant="outline" @click="playAndWait"><au-icon icon="braces" decorative /> {{ copy.staticText.playAndAwaitWith }} <code class="ml-1">await animation</code></au-button>
          </div>
        </au-card>

        <EventLog
          class="mt-4"
          :eyebrow="copy.staticText.lifecycle"
          :title="copy.staticText.eventLog"
          :entries="logs"
          :empty-message="copy.staticText.callbacksWillAppearHereWhenYouPlayTheAnimation"
          @clear="logs = []"
        />
      </div>
    </div>
  </div>
</template>
