<script setup lang="ts">
import LabeledSlider from '../components/LabeledSlider.vue';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { useAppStore } from '../stores/app';
import { keyframes, stagger, sequence as composeSequence, parallel, staggered, type AnimationState, type Keyframes, type Timeline } from '@lib';
import { animate, type DOMAnimation } from '@lib/dom';

const appStore = useAppStore();
const copy = computed(() => appStore.app.view.apiPlayground);

const sequenceCode = `import { keyframes } from '@re-code/flux';

const motion = keyframes({
  duration: 900,
  keyframes: [
    { value: 0, offset: 0 },
    { value: 140, offset: 0.35, easing: 'easeOutCubic' },
    { value: 70, offset: 0.68, easing: 'easeInOutQuad' },
    { value: 180, offset: 1 },
  ],
});

motion.play();
await motion;`;

const domCode = `import { stagger } from '@re-code/flux';
import { animate } from '@re-code/flux/dom';

const entrance = animate('.demo-item', {
  properties: {
    opacity: {
      values: [0.2, 1],
      duration: 280,
      easing: 'easeOutQuad',
    },
    transform: {
      keyframes: [
        { value: 'translateY(14px) scale(0.96)', offset: 0, easing: 'easeOutCubic' },
        { value: 'translateY(0px) scale(1)', offset: 1 },
      ],
      duration: 550,
      delay: 60,
    },
    backgroundColor: {
      values: ['rgb(75, 70, 130)', 'rgb(105, 95, 210)'],
      duration: 420,
      delay: 90,
    },
  },
  // A global duration/easing is optional when each property defines its own.
  stagger: stagger(85, { from: 'center', easing: 'easeOutCubic' }),
});

entrance.play();
await entrance;
entrance.dispose(); // Restores original inline styles and releases bindings.`;

const sequence: Keyframes<number> = keyframes({
  duration: 900,
  easing: 'linear',
  keyframes: [
    { value: 0, offset: 0 },
    { value: 140, offset: 0.35, easing: 'easeOutCubic' },
    { value: 70, offset: 0.68, easing: 'easeInOutQuad' },
    { value: 180, offset: 1 },
  ],
});
const sequenceValue = ref(sequence.value$.value);
const sequenceProgress = ref(0);
const sequenceState = ref<AnimationState>(sequence.state$.value);
const sequenceStateLabel = computed(() => {
  const labels: Record<string, string> = { idle: copy.value.staticText.idle, running: copy.value.staticText.running, paused: copy.value.staticText.paused, completed: copy.value.staticText.completed, stopped: copy.value.staticText.stopped };
  return labels[sequenceState.value] ?? sequenceState.value;
});
const sequenceSubscription = sequence.value$.subscribe((value) => { sequenceValue.value = value; });
const progressSubscription = sequence.progress$.subscribe((value) => { sequenceProgress.value = value; });
const stateSubscription = sequence.state$.subscribe((state) => { sequenceState.value = state; });
 
const sequenceLeft = computed(() => `${8 + (Math.max(0, Math.min(200, sequenceValue.value)) / 200) * 84}%`);

const domAnimation = shallowRef<DOMAnimation | null>(null);
const domState = ref<'ready' | 'playing' | 'completed'>('ready');
const domStateLabel = computed(() => ({ ready: copy.value.staticText.ready, playing: copy.value.staticText.playing, completed: copy.value.staticText.completed }[domState.value]));
const domDuration = ref(550);
const domStagger = ref(85);
const demoCount = 5;

function createDOMAnimation(): void {
  domAnimation.value?.dispose();
  domAnimation.value = animate('.api-demo-item', {
    properties: {
      opacity: {
        values: [0.2, 1],
        duration: Math.max(100, Math.round(domDuration.value * 0.55)),
        easing: 'easeOutQuad',
      },
      transform: {
        keyframes: [
          { value: 'translateY(14px) scale(0.96)', offset: 0, easing: 'easeOutCubic' },
          { value: 'translateY(0px) scale(1)', offset: 1 },
        ],
        duration: domDuration.value,
        delay: 60,
      },
      backgroundColor: {
        values: ['rgb(75, 70, 130)', 'rgb(105, 95, 210)'],
        duration: Math.max(100, Math.round(domDuration.value * 0.78)),
        delay: 90,
      },
    },
    stagger: stagger(domStagger.value, { from: 'center', easing: 'easeOutCubic' }),
    onStart: () => { domState.value = 'playing'; },
    onComplete: () => { domState.value = 'completed'; },
    onStop: () => { domState.value = 'ready'; },
  });
  domState.value = 'ready';
}

function playDOMAnimation(): void {
  if (!domAnimation.value) createDOMAnimation();
  domAnimation.value?.play();
}

function resetDOMAnimation(): void {
  createDOMAnimation();
}

function disposeDOMAnimation(): void {
  domAnimation.value?.dispose();
  domAnimation.value = null;
  domState.value = 'ready';
}

function seekSequence(value: number | number[]): void {
  const progress = Array.isArray(value) ? value[0] ?? 0 : value;
  sequence.seek(progress * sequence.duration);
}
function playSequence(): void { sequence.play(); }
function restartSequence(): void { sequence.restart(); }
function stopSequence(): void { sequence.stop(); }

type CompositionMode = 'sequence' | 'parallel' | 'staggered';
const compositionMode = ref<CompositionMode>('staggered');
const compositionProgress = ref([0, 0, 0]);
const compositionSegments = ref<Array<{ startTime: number; endTime: number }>>([]);
const compositionDuration = ref(0);
const compositionCode = computed(() => ({
  sequence: `import { keyframes, sequence } from '@re-code/flux';

const items = [
  keyframes({ duration: 460, keyframes: [{ value: 0 }, { value: 1 }] }),
  keyframes({ duration: 620, keyframes: [{ value: 0 }, { value: 1 }] }),
  keyframes({ duration: 540, keyframes: [{ value: 0 }, { value: 1 }] }),
];

sequence(items).play();`,
  parallel: `import { keyframes, parallel } from '@re-code/flux';

const items = [
  keyframes({ duration: 460, keyframes: [{ value: 0 }, { value: 1 }] }),
  keyframes({ duration: 620, keyframes: [{ value: 0 }, { value: 1 }] }),
  keyframes({ duration: 540, keyframes: [{ value: 0 }, { value: 1 }] }),
];

parallel(items).play();`,
  staggered: `import { keyframes, staggered } from '@re-code/flux';

const items = [first, second, third];

staggered(items, 100, { from: 'center' }).play();`,
}[compositionMode.value]));
let compositionTimeline: Timeline | null = null;
let compositionItems: Keyframes<number>[] = [];
let compositionSubscriptions: Array<{ unsubscribe(): void }> = [];

function playComposition(mode: CompositionMode): void {
  compositionTimeline?.stop();
  compositionSubscriptions.forEach((subscription) => subscription.unsubscribe());
  compositionItems = [460, 620, 540].map((duration) => keyframes({
    duration,
    easing: 'easeOutCubic',
    keyframes: [{ value: 0, offset: 0 }, { value: 1, offset: 1 }],
  }));
  compositionProgress.value = [0, 0, 0];
  compositionItems.forEach((item, index) => {
    compositionSubscriptions.push(item.progress$.subscribe((progress) => {
      compositionProgress.value = compositionProgress.value.map((current, currentIndex) => currentIndex === index ? progress : current);
    }));
  });
  if (mode === 'sequence') compositionTimeline = composeSequence(compositionItems);
  else if (mode === 'parallel') compositionTimeline = parallel(compositionItems);
  else compositionTimeline = staggered(compositionItems, 100, { from: 'center' });
  compositionMode.value = mode;
  compositionSegments.value = compositionTimeline.segments.map(({ startTime, endTime }) => ({ startTime, endTime }));
  compositionDuration.value = compositionTimeline.duration;
  compositionTimeline.play();
}

onMounted(() => createDOMAnimation());
onBeforeUnmount(() => {
  disposeDOMAnimation();
  sequence.stop();
  compositionTimeline?.stop();
  compositionSubscriptions.forEach((subscription) => subscription.unsubscribe());
  sequenceSubscription.unsubscribe();
  progressSubscription.unsubscribe();
  stateSubscription.unsubscribe();
});
</script>

<template>
  <div class="playground-route playground-route--api api-playground">
<div class="rx-grid" style="align-items: stretch">
      <div class="rx-col" style="--rx-col-span: 12; --rx-col-lg: 5">
        <div class="h-100"><au-card variant="outlined" padding="none">
          <div class="api-example-header">
            <div class="api-example-eyebrow text-primary">{{ copy.staticText.text01HeadlessValues }}</div>
            <h2 class="api-example-title">{{ copy.staticText.typedKeyframes }}</h2>
            <p class="api-example-description">{{ copy.staticText.offsetsAreNormalizedTo01EachKeyframeCanOverrideTheEasingUsedByItsOutgoingSegment }}</p>
          </div>
          <hr class="rx-divider" />
          <div class="rx-card__body pa-4 pa-md-5">
            <div class="api-keyframe-stage mb-4">
              <div class="api-keyframe-grid" />
              <div class="api-keyframe-track" />
              <div class="api-keyframe-object" :style="{ left: sequenceLeft }">{{ Math.round(sequenceValue) }}</div>
              <div class="api-keyframe-markers"><span>0</span><span>140</span><span>70</span><span>180</span></div>
            </div>
            <div class="rx-grid rx-grid--dense mb-3">
              <div class="rx-col" style="--rx-col-span: 4"><div class="rx-sheet pa-3"><div class="text-caption text-medium-emphasis">{{ copy.staticText.value }}</div><div class="text-body-1 font-weight-bold">{{ sequenceValue.toFixed(1) }}</div></div></div>
              <div class="rx-col" style="--rx-col-span: 4"><div class="rx-sheet pa-3"><div class="text-caption text-medium-emphasis">{{ copy.staticText.progress }}</div><div class="text-body-1 font-weight-bold">{{ Math.round(sequenceProgress * 100) }}%</div></div></div>
              <div class="rx-col" style="--rx-col-span: 4"><div class="rx-sheet pa-3"><div class="text-caption text-medium-emphasis">{{ copy.staticText.state }}</div><div class="text-body-1 font-weight-bold">{{ sequenceStateLabel }}</div></div></div>
            </div>
            <LabeledSlider :model-value="sequenceProgress" :label="copy.staticText.seekKeyframeSequence" :min="0" :max="1" :step="0.01" class="mb-3" @update:model-value="seekSequence" />
            <div class="d-flex flex-wrap ga-2">
              <au-button variant="primary" @click="playSequence"><au-icon icon="play" decorative /> {{ copy.staticText.play }}</au-button>
              <au-button variant="outline" @click="restartSequence"><au-icon icon="rotate-ccw" decorative /> {{ copy.staticText.restart }}</au-button>
              <au-button variant="outline" @click="stopSequence"><au-icon icon="square" decorative /> {{ copy.staticText.stop }}</au-button>
            </div>
            <div class="rx-accordion mt-5">
              <details class="rx-accordion__item"><summary class="rx-accordion__title">{{ copy.staticText.viewTheTypescript }}</summary><div class="rx-accordion__content">
                <div class="rx-accordion__text"><pre class="api-code"><code>{{ sequenceCode }}</code></pre></div>
              </div></details>
            </div>
          </div>
        </au-card></div>
      </div>

      <div class="rx-col" style="--rx-col-span: 12; --rx-col-lg: 7">
        <div class="h-100"><au-card variant="outlined" padding="none">
          <div class="api-example-header">
            <div class="api-example-eyebrow text-secondary">{{ copy.staticText.text02DomTargets }}</div>
            <h2 class="api-example-title">{{ copy.staticText.selectorsArraysAndStagger }}</h2>
            <p class="api-example-description">{{ copy.staticText.passASelectorAnElementOrAnIterableSuchAsANodelistEveryTargetAndPropertySharesOneTimeline }}</p>
          </div>
          <hr class="rx-divider" />
          <div class="rx-card__body pa-4 pa-md-5">
            <div class="api-demo-stage mb-4" :aria-label="copy.staticText.fiveElementsAnimatedByOneSelector">
              <div v-for="index in demoCount" :key="index" class="api-demo-item" :data-index="index">{{ String(index).padStart(2, '0') }}</div>
            </div>
            <div class="d-flex flex-wrap align-center ga-2 mb-4">
              <au-badge variant="soft" color="primary" size="small" pill>{{ copy.staticText.selectorApiDemoItem }}</au-badge>
              <au-badge variant="soft" color="secondary" size="small" pill>{{ copy.staticText.propertySpecificTiming }}</au-badge>
              <au-badge variant="soft" :color="domState === 'playing' ? 'success' : 'neutral'" size="small" pill role="status" aria-live="polite">{{ domStateLabel }}</au-badge>
            </div>
            <div class="rx-grid rx-grid--dense mb-2">
              <div class="rx-col" style="--rx-col-span: 6"><LabeledSlider v-model="domDuration" :label="copy.staticText.durationMs" :min="200" :max="1400" :step="50" /></div>
              <div class="rx-col" style="--rx-col-span: 6"><LabeledSlider v-model="domStagger" :label="copy.staticText.staggerMs" :min="0" :max="180" :step="5" /></div>
            </div>
            <div class="d-flex flex-wrap ga-2 mb-4">
              <au-button variant="primary" @click="playDOMAnimation"><au-icon icon="play" decorative /> {{ copy.staticText.play }}</au-button>
              <au-button variant="outline" @click="resetDOMAnimation"><au-icon icon="rotate-ccw" decorative /> {{ copy.staticText.applyAndReset }}</au-button>
              <au-button variant="outline" @click="disposeDOMAnimation"><au-icon icon="brush-cleaning" decorative /> {{ copy.staticText.dispose }}</au-button>
            </div>
            <p class="text-body-2 text-medium-emphasis mb-3">{{ copy.staticText.eachPropertyCanDefineItsOwnValuesOrExplicitKeyframesDurationDelayEasingRepeatAndYoyoBehaviorGlobalTimingOptionsAreFallbacksAStaggerDelayIsAddedToEachPropertySDelayCall }} <code>dispose()</code> {{ copy.staticText.toRestoreInlineStylesAndReleaseBindings }}</p>
            <div class="rx-accordion">
              <details class="rx-accordion__item"><summary class="rx-accordion__title">{{ copy.staticText.viewTheTypescript }}</summary><div class="rx-accordion__content">
                <div class="rx-accordion__text"><pre class="api-code"><code>{{ domCode }}</code></pre></div>
              </div></details>
            </div>
          </div>
        </au-card></div>
      </div>
    </div>

    <div class="mt-6 composition-helper-card"><au-card variant="outlined" padding="none">
      <div class="api-example-header">
        <div class="api-example-eyebrow text-secondary">{{ copy.staticText.text03CompositionHelpers }}</div>
        <h2 class="api-example-title">{{ copy.staticText.sequenceParallelAndStaggeredTimelines }}</h2>
        <p class="api-example-description">{{ copy.staticText.composeHeadlessAnimatableitemsWithoutWritingManualOffsetsSwitchModesToCompareEachTimingModel }}</p>
      </div>
      <hr class="rx-divider" />
      <div class="rx-card__body pa-4 pa-md-5">
        <div class="composition-helper-stage mb-4" role="img" :aria-label="copy.staticText.threeAnimatedTracksShowingTheSelectedTimelineComposition">
          <div v-for="(progress, index) in compositionProgress" :key="index" class="composition-helper-track">
            <span class="composition-helper-track__label">{{ ['A', 'B', 'C'][index] }}</span>
            <span class="composition-helper-track__rail">
              <span class="composition-helper-track__fill" :class="`composition-helper-track__fill--${index + 1}`" :style="{ width: `${Math.max(0, Math.min(1, progress)) * 100}%` }" />
            </span>
            <span class="composition-helper-track__percent">{{ compositionSegments[index] ? compositionSegments[index].startTime + ' ' + copy.staticText.millisecondsAbbreviation : '—' }} · {{ Math.round(progress * 100) }}%</span>
          </div>
        </div>
        <p class="text-caption text-medium-emphasis mb-3">{{ copy.staticText.compositionDurationSummary.replace('{duration}', String(compositionDuration)) }}</p>
        <div class="d-flex flex-wrap ga-2 mb-4" role="group" :aria-label="copy.staticText.chooseTimelineComposition">
          <au-button :variant="compositionMode === 'sequence' ? 'primary' : 'outline'" @click="playComposition('sequence')">{{ copy.staticText.sequence }}</au-button>
          <au-button :variant="compositionMode === 'parallel' ? 'primary' : 'outline'" @click="playComposition('parallel')">{{ copy.staticText.parallel }}</au-button>
          <au-button :variant="compositionMode === 'staggered' ? 'primary' : 'outline'" @click="playComposition('staggered')">{{ copy.staticText.staggeredFromCenter }}</au-button>
        </div>
        <div class="rx-accordion">
          <details class="rx-accordion__item"><summary class="rx-accordion__title">{{ copy.staticText.viewTheTypescript }}</summary><div class="rx-accordion__content"><div class="rx-accordion__text"><pre class="api-code"><code>{{ compositionCode }}</code></pre></div></div></details>
        </div>
      </div>
    </au-card></div>

    <div class="mt-6"><au-alert variant="info">
      <strong>{{ copy.staticText.headlessByDesign }}</strong> {{ copy.staticText.import }} <code>keyframes</code> {{ copy.staticText.from }} <code>@re-code/flux</code> {{ copy.staticText.forGenericValuesImport }} <code>animate</code> {{ copy.staticText.from }} <code>@re-code/flux/dom</code> {{ copy.staticText.onlyWhenYouWantSelectorResolutionAndCssPropertyBinding }}
    </au-alert></div>
  </div>
</template>

<style scoped lang="scss" src="../styles/views/api-playground.scss"></style>
