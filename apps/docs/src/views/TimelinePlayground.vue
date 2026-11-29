<script setup lang="ts">
import { vAuModel } from '../aurora/vAuModel';
import LabeledSlider from '../components/LabeledSlider.vue';
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watchEffect } from 'vue';
import { Animation, Timeline } from '@lib';
import type { TimelineOffset } from '@lib';
import MetricTile from '../components/MetricTile.vue';
import EventLog from '../components/EventLog.vue';
import { useAppStore } from '../stores/app';
import { useMotionSource } from '../motion/useMotionSource';

useMotionSource({ primitive: 'Timeline', label: 'Timeline playground' });

const appStore = useAppStore();
const copy = computed(() => appStore.app.view.timelinePlayground);

type OffsetKind = 'start' | 'seq' | 'plus' | 'minus' | 'parallel' | 'absolute';
interface StepConfig { label: string; duration: number; offset: OffsetKind; amount: number; absolute: number; }
const steps = reactive<StepConfig[]>([
  { label: copy.value.staticText.entrance, duration: 650, offset: 'start', amount: 100, absolute: 0 },
  { label: copy.value.staticText.movement, duration: 900, offset: 'seq', amount: 160, absolute: 400 },
  { label: copy.value.staticText.emphasis, duration: 700, offset: 'parallel', amount: 100, absolute: 850 },
]);
const progress = ref(0);
const state = ref('idle');
const stepProgress = ref<number[]>([0, 0, 0]);
const logs = ref<string[]>([]);
const origin = Date.now();
const stepAnimations = shallowRef<Animation[]>([]);

function log(message: string): void {
  const elapsed = String(Date.now() - origin).padStart(5, '0');
  logs.value.unshift(`${elapsed} ms  ${message}`);
  logs.value = logs.value.slice(0, 30);
}

function resolveStepOffset(step: StepConfig): TimelineOffset | undefined {
  if (step.offset === 'start') return 0;
  if (step.offset === 'seq') return undefined;
  if (step.offset === 'plus') return `+=${step.amount}`;
  if (step.offset === 'minus') return `-=${step.amount}`;
  if (step.offset === 'parallel') return '<';
  return Math.max(0, step.absolute);
}

function createTimeline(): Timeline {
  const nextItems = steps.map((step, index) => new Animation({
    duration: step.duration,
    easing: index === 1 ? 'easeInOutCubic' : 'easeOutCubic',
    onStart: () => log(`${step.label}: onStart()`),
    onComplete: () => log(`${step.label}: onComplete()`),
    onUpdate: () => undefined,
  }));
  stepAnimations.value = nextItems;
  const nextTimeline = new Timeline({
    onStart: () => log(copy.value.staticText.timelineOnStartEvent),
    onUpdate: () => undefined,
    onComplete: () => log(copy.value.staticText.timelineOnCompleteEvent),
    onPause: () => log(copy.value.staticText.timelineOnPauseEvent),
    onResume: () => log(copy.value.staticText.timelineOnResumeEvent),
    onStop: () => log(copy.value.staticText.timelineOnStopEvent),
  });
  nextItems.forEach((item, index) => nextTimeline.add(item, resolveStepOffset(steps[index]!)));
  return nextTimeline;
}

const timeline = shallowRef<Timeline>(createTimeline());
watchEffect((onCleanup) => {
  const current = timeline.value;
  const currentItems = stepAnimations.value;
  const subscriptions = [current.progress$.subscribe((value) => { progress.value = value; }), current.state$.subscribe((value) => { state.value = value; })];
  currentItems.forEach((item, index) => subscriptions.push(item.progress$.subscribe((value) => { stepProgress.value[index] = value; })));
  onCleanup(() => subscriptions.forEach((subscription) => subscription.unsubscribe()));
});

function applyOptions(): void {
  timeline.value.stop();
  logs.value = [];
  stepProgress.value = [0, 0, 0];
  timeline.value = createTimeline();
  log(copy.value.staticText.timelineRebuiltWithCurrentOffsets);
}

async function playAndWait(): Promise<void> {
  const current = timeline.value;
  current.play();
  log(copy.value.staticText.awaitTimeline);
  try { await current; log(copy.value.staticText.awaitResolved); }
  catch (error: unknown) { log(`await rejected: ${error instanceof Error ? error.message : String(error)}`); }
}

const duration = computed(() => Math.max(timeline.value.duration, 1));
const progressLabel = computed(() => `${Math.round(progress.value * 100)}%`);
const stateLabels: Record<string, string> = { idle: copy.value.staticText.idle, running: copy.value.staticText.running, paused: copy.value.staticText.paused, completed: copy.value.staticText.completed, stopped: copy.value.staticText.stopped };
const stateLabel = computed(() => stateLabels[state.value] ?? state.value);
const segments = computed(() => timeline.value.segments);
const ganttRows = computed(() => segments.value.map((segment, index) => {
  const leftPercent = Math.min(100, Math.max(0, segment.startTime / duration.value * 100));
  const requestedWidth = Math.max(1.5, segment.duration / duration.value * 100);
  const widthPercent = Math.min(100 - leftPercent, requestedWidth);
  return { ...segment, label: steps[index]?.label ?? copy.value.staticText.segmentNumber.replace('{number}', String(index + 1)), leftPercent, widthPercent };
}));
function seekFromInput(value: number | number[]): void {
  const normalized = Array.isArray(value) ? (value[0] ?? 0) : value;
  timeline.value.seek(normalized * duration.value);
}
function playTimeline(): void { timeline.value.play(); }
function pauseTimeline(): void { timeline.value.pause(); }
function stopTimeline(): void { timeline.value.stop(); }
function restartTimeline(): void { timeline.value.restart(); }
onBeforeUnmount(() => {
   
  timeline.value.stop();
});
</script>

<template>
  <div class="playground-route playground-route--timeline">
<div class="rx-grid" style="align-items: start">
      <div class="rx-col" style="--rx-col-span: 12; --rx-col-md: 4; --rx-col-lg: 3">
        <au-card variant="outlined" padding="none">
          <div class="rx-card__title d-flex align-center justify-space-between p-4">
            <div><div class="text-overline text-primary">{{ copy.staticText.composition }}</div><h2 class="text-h6 m-0">{{ steps.length }} {{ copy.staticText.segments }}</h2></div>
            <au-badge variant="soft" color="neutral" size="small" pill>{{ copy.staticText.ms }}</au-badge>
          </div>
          <hr class="rx-divider" />
          <div class="rx-card__body p-4">
            <div v-for="(step, index) in steps" :key="step.label" class="mb-6">
              <div class="d-flex align-center gap-2 mb-3"><au-badge variant="soft" color="primary" pill>{{ index + 1 }}</au-badge><span class="text-subtitle-2 font-weight-bold">{{ step.label }}</span></div>
              <div class="d-flex justify-end mb-1"><au-badge variant="soft" color="primary" size="small" pill>{{ step.duration }} ms</au-badge></div>
              <LabeledSlider :label="copy.staticText.segmentDurationMilliseconds" v-model="step.duration" :min="150" :max="1600" :step="50" class="mb-3" />
              <div class="mb-2"><au-select :label="copy.staticText.offset" v-au-model.change="[step.offset, (next: unknown) => (step.offset = next as typeof step.offset)]"><option v-for="option in [{ title: copy.staticText.startAtZero, value: 'start' }, { title: copy.staticText.sequential, value: 'seq' }, { title: copy.staticText.plusDelay, value: 'plus' }, { title: copy.staticText.minusOverlap, value: 'minus' }, { title: copy.staticText.parallel, value: 'parallel' }, { title: copy.staticText.absolute, value: 'absolute' }]" :key="option.value" :value="option.value">{{ option.title }}</option></au-select></div>
              <template v-if="step.offset === 'plus' || step.offset === 'minus'">
                <div class="d-flex justify-end mb-1"><au-badge variant="soft" color="neutral" size="small" pill>{{ step.amount }} ms</au-badge></div>
                <LabeledSlider :label="step.offset === 'plus' ? copy.staticText.offsetDelay : copy.staticText.offsetOverlap" v-model="step.amount" :min="0" :max="500" :step="25" />
              </template>
              <template v-if="step.offset === 'absolute'">
                <div class="d-flex justify-end mb-1"><au-badge variant="soft" color="neutral" size="small" pill>{{ step.absolute }} ms</au-badge></div>
                <LabeledSlider :label="copy.staticText.absoluteStartTimeMilliseconds" v-model="step.absolute" :min="0" :max="2000" :step="50" />
              </template>
              <hr class="rx-divider mt-5" v-if="index < steps.length - 1" />
            </div>
          </div>
          <hr class="rx-divider" />
          <div class="rx-card__actions d-flex flex-column align-stretch p-4 gap-2">
            <div class="rx-block-button"><au-button variant="primary" @click="applyOptions"><au-icon icon="refresh-cw" decorative /> {{ copy.staticText.applyComposition }}</au-button></div>
            <p class="text-caption text-medium-emphasis mb-0">{{ copy.staticText.offsetsResolveInInsertionOrderStartTimesAreClampedToZero }}</p>
          </div>
        </au-card>
      </div>

      <div class="rx-col" style="--rx-col-span: 12; --rx-col-md: 8; --rx-col-lg: 9">
        <au-card variant="outlined" padding="none">
          <div class="rx-card__title d-flex flex-wrap align-center justify-space-between gap-3 p-4">
            <div><div class="text-overline text-primary">{{ copy.staticText.timelineInspector }}</div><h2 class="text-h6 m-0">{{ copy.staticText.ganttView }}</h2></div>
            <au-badge variant="soft" :color="state === 'running' ? 'success' : state === 'paused' ? 'warning' : state === 'completed' ? 'secondary' : 'neutral'" size="small" pill role="status" aria-live="polite">{{ stateLabel }}</au-badge>
          </div>
          <hr class="rx-divider" />
          <div class="rx-card__body p-4 p-md-5">
            <div class="gantt-ruler"><span>{{ copy.staticText.text0Ms }}</span><span>{{ Math.round(duration / 2) }} ms</span><span>{{ Math.round(duration) }} ms</span></div>
            <div class="gantt-chart">
              <div class="gantt-playhead" :class="{ 'gantt-playhead--end': progress > 0.72 }" :style="{ left: `${Math.min(100, Math.max(0, progress * 100))}%` }"><span>{{ Math.round(progress * duration) }} ms</span></div>
              <div v-for="(segment, index) in ganttRows" :key="index" class="gantt-row">
                <span class="gantt-label">{{ segment.label }}</span>
                <div class="gantt-lane"><div class="gantt-segment" role="img" :aria-label="copy.staticText.startsAtAndEndsAt.replace('{label}', segment.label).replace('{start}', String(Math.round(segment.startTime))).replace('{end}', Number.isFinite(segment.endTime) ? String(Math.round(segment.endTime)) : copy.staticText.infinity)" :class="`segment-${index}`" :style="{ left: `${segment.leftPercent}%`, width: `${segment.widthPercent}%` }"><span v-if="segment.widthPercent >= 17">{{ Math.round(segment.startTime) }}–{{ Number.isFinite(segment.endTime) ? Math.round(segment.endTime) : '∞' }} ms</span></div></div>
              </div>
            </div>
            <progress class="rx-progress my-5" :value="progress * 100" max="100" :aria-label="copy.staticText.timelineProgress" :aria-valuetext="progressLabel"></progress>
            <div class="rx-grid rx-grid--dense mb-4">
              <div class="rx-col" style="--rx-col-span: 4"><MetricTile :label="copy.staticText.duration" :value="`${Math.round(timeline.duration)} ms`" /></div>
              <div class="rx-col" style="--rx-col-span: 4"><MetricTile :label="copy.staticText.progress" :value="progressLabel" /></div>
              <div class="rx-col" style="--rx-col-span: 4"><MetricTile :label="copy.staticText.segments" :value="segments.length" /></div>
            </div>
            <div class="d-flex flex-wrap gap-2 mb-5">
              <au-button variant="primary" @click="playTimeline"><au-icon icon="play" decorative /> {{ copy.staticText.play }}</au-button>
              <au-button variant="secondary" @click="pauseTimeline"><au-icon icon="pause" decorative /> {{ copy.staticText.pause }}</au-button>
              <au-button variant="secondary" @click="stopTimeline"><au-icon icon="square" decorative /> {{ copy.staticText.stop }}</au-button>
              <au-button variant="secondary" @click="restartTimeline"><au-icon icon="rotate-ccw" decorative /> {{ copy.staticText.restart }}</au-button>
            </div>
            <div class="mb-5"><div class="d-flex justify-end mb-1"><au-badge variant="soft" color="neutral" size="small" pill>{{ progressLabel }}</au-badge></div><LabeledSlider :label="copy.staticText.seekTimelineProgress" :model-value="progress" :min="0" :max="1" :step="0.01" @update:model-value="seekFromInput" /></div>
            <au-button variant="outline" @click="playAndWait"><au-icon icon="braces" decorative /> {{ copy.staticText.playAndAwaitWith }} <code>await timeline</code></au-button>
          </div>
        </au-card>

        <div class="mt-4"><au-card variant="outlined" padding="none">
          <div class="rx-card__title p-4"><div><div class="text-overline text-primary">{{ copy.staticText.childrenControlledBySeek }}</div><h2 class="text-h6 m-0">{{ copy.staticText.items }}</h2></div></div>
          <hr class="rx-divider" />
          <div class="rx-card__body p-4"><div class="timeline-objects"><div v-for="(step, index) in steps" :key="step.label" class="timeline-object-row"><span>{{ step.label }}</span><div class="object-track"><div class="object-rail"><div class="object-box" :class="`segment-${index}`" :style="{ left: `${Math.min(1, Math.max(0, stepProgress[index] ?? 0)) * 100}%`, transform: `translateX(-50%) scale(${0.8 + (stepProgress[index] ?? 0) * 0.2})`, opacity: String(0.35 + (stepProgress[index] ?? 0) * 0.65) }"><span>{{ index + 1 }}</span></div></div></div><b>{{ Math.round((stepProgress[index] ?? 0) * 100) }}%</b></div></div></div>
        </au-card></div>

        <EventLog
          class="mt-4"
          :eyebrow="copy.staticText.lifecycle"
          :title="copy.staticText.eventLog"
          :entries="logs"
          :empty-message="copy.staticText.timelineAndChildEventsWillAppearHere"
          @clear="logs = []"
        />
      </div>
    </div>
  </div>
</template>
