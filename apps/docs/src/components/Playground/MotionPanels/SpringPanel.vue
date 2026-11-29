<script setup lang="ts">
import { useAppStore } from '../../../stores/app';
import { onBeforeUnmount, ref, shallowRef, watchEffect , computed} from 'vue';
import { projectInertiaTarget, RetargetableMotion, type AnimationState } from '@lib';
import LabeledSlider from '../../LabeledSlider.vue';
import MetricTile from '../../MetricTile.vue';
import EventLog from '../../EventLog.vue';
import CodeBlock, { type ScrubParam } from '../../CodeBlock.vue';
import { useMotionSource } from '../../../motion/useMotionSource';

useMotionSource({ primitive: 'RetargetableMotion', label: 'Spring physics playground' });


const appStore = useAppStore();
const copy = computed(() => appStore.app.view.motionPanelSpring);
const stiffness = ref(260);
const damping = ref(30);
const releaseVelocity = ref(520);
const inertiaFriction = ref(6);
const projectedTarget = ref<number | null>(null);
const motionLogs = ref<string[]>([]);
function addMotionLog(message: string): void {
  motionLogs.value = [`${new Date().toLocaleTimeString()} · ${message}`, ...motionLogs.value].slice(0, 12);
}
function createMotion(): RetargetableMotion {
  return new RetargetableMotion({ initialValue: 36, stiffness: stiffness.value, damping: damping.value, onComplete: () => addMotionLog(copy.value.staticText.springSettledLog) });
}
const motion = shallowRef(createMotion());
const motionValue = ref(motion.value.value$.value);
const motionVelocity = ref(motion.value.velocity$.value);
const motionTarget = ref(motion.value.target$.value);
const motionState = ref<AnimationState>(motion.value.state$.value);
watchEffect((onCleanup) => {
  const current = motion.value;
  const subscriptions = [
    current.value$.subscribe((value) => { motionValue.value = value; }),
    current.velocity$.subscribe((value) => { motionVelocity.value = value; }),
    current.target$.subscribe((value) => { motionTarget.value = value; }),
    current.state$.subscribe((value) => { motionState.value = value; }),
  ];
  onCleanup(() => subscriptions.forEach((subscription) => subscription.unsubscribe()));
});
function retarget(target: number): void {
  const previous = motion.value.currentSample;
  motion.value.to(target, { stiffness: stiffness.value, damping: damping.value });
  addMotionLog(copy.value.staticText.retargetedLog.replace('{position}', previous.value.toFixed(1)).replace('{target}', String(target)).replace('{velocity}', previous.velocity.toFixed(1)));
}
function applySpringSettings(): void {
  motion.value.to(motion.value.target$.value, { stiffness: stiffness.value, damping: damping.value });
  addMotionLog(copy.value.staticText.springParametersUpdatedLog.replace('{stiffness}', String(stiffness.value)).replace('{damping}', String(damping.value)));
}
function projectRelease(): void {
  const target = projectInertiaTarget(motionValue.value, releaseVelocity.value, inertiaFriction.value, { min: 0, max: 300 });
  projectedTarget.value = target;
  retarget(target);
  addMotionLog(copy.value.staticText.inertiaProjectedEndpointLog.replace('{target}', target.toFixed(1)).replace('{velocity}', String(releaseVelocity.value)));
}
const motionStateLabel = computed(() => ({ idle: copy.value.staticText.idle, running: copy.value.staticText.running, paused: copy.value.staticText.pausedState, completed: copy.value.staticText.completed, stopped: copy.value.staticText.stopped }[motionState.value] ?? motionState.value));
const springCode = `import { RetargetableMotion, projectInertiaTarget } from '@re-code/flux';

const motion = new RetargetableMotion({ initialValue: 36, stiffness: {{stiffness}}, damping: {{damping}} });
motion.value$.subscribe(render);
motion.to(250);
motion.to(100); // Retarget without resetting velocity.
const endpoint = projectInertiaTarget(position, velocity, 6, { min: 0, max: 300 });`;
const springParams = computed<Record<string, ScrubParam>>(() => ({
  stiffness: { value: stiffness.value, initial: 260, min: 60, max: 500, step: 1, label: 'stiffness' },
  damping: { value: damping.value, initial: 30, min: 5, max: 60, step: 1, label: 'damping' },
}));
/** Scrubbing a number in the snippet moves the same sliders and retargets the running spring in flight. */
function scrubSpring(name: string, value: number): void {
  if (name === 'stiffness') stiffness.value = value;
  else damping.value = value;
  applySpringSettings();
}
function resetSpring(): void {
  stiffness.value = 260;
  damping.value = 30;
  applySpringSettings();
}
onBeforeUnmount(() => motion.value.dispose());
</script>

<template>
  <div class="motion-playground-card"><au-card variant="outlined" padding="none">
    <div class="rx-card__title p-4">
      <div class="text-overline text-secondary">{{ copy.staticText.text02RETARGETING }}</div>
      <h2 class="text-h6 m-0">{{ copy.staticText.springMotion }}</h2>
      <p class="text-body-2 text-medium-emphasis mt-2 mb-0">{{ copy.staticText.changeTheTargetWhileMovingPositionAnd2ea5b8 }}</p>
    </div>
    <hr class="rx-divider" />
    <div class="rx-card__body p-4 p-md-5">
      <div class="spring-stage mb-4">
        <div class="spring-stage__rail">
          <div class="spring-stage__target" :class="{ 'spring-stage__target--end': motionTarget > 220 }" :style="{ left: `${Math.min(100, Math.max(0, motionTarget / 300 * 100))}%` }"><span>{{ copy.staticText.target }}</span></div>
          <div class="spring-stage__object" :style="{ left: `${Math.min(100, Math.max(0, motionValue / 300 * 100))}%` }"><span>{{ copy.staticText.re }}</span></div>
        </div>
        <div class="spring-stage__axis"><span>0</span><span>{{ copy.staticText.text300Units }}</span></div>
      </div>

      <div class="text-body-2 font-weight-medium mb-2">{{ copy.staticText.retargetDuringMotion }}</div>
      <div class="d-flex flex-wrap gap-2 mb-5">
        <au-button :variant="motionTarget === target ? 'primary' : 'secondary'" v-for="target in [30, 90, 170, 250]" :key="target" @click="retarget(target)">{{ copy.staticText.to }} {{ target }}</au-button>
      </div>
      <div class="mb-5"><au-card variant="surface" padding="none">
        <div class="rx-card__body p-4">
          <div class="text-subtitle-2 font-weight-bold mb-1">{{ copy.staticText.inertiaProjection }}</div>
          <p class="text-caption text-medium-emphasis mb-3">{{ copy.staticText.estimateAnEndpointFromReleaseVelocityUnitse1b43d }}</p>
          <div class="d-flex justify-end text-body-2 mb-1"><au-badge variant="soft" color="neutral" size="small" pill>{{ releaseVelocity }} {{ copy.staticText.uS }}</au-badge></div>
          <LabeledSlider :label="copy.staticText.releaseVelocityUnitsPerSecond" v-model="releaseVelocity" :min="-1200" :max="1200" :step="40" class="mb-3" />
          <div class="d-flex justify-end text-body-2 mb-1"><au-badge variant="soft" color="neutral" size="small" pill>{{ inertiaFriction }}</au-badge></div>
          <LabeledSlider :label="copy.staticText.inertiaFriction" v-model="inertiaFriction" :min="2" :max="12" :step="1" class="mb-3" />
          <div class="d-flex flex-wrap align-center gap-3">
            <au-button variant="secondary" @click="projectRelease"><au-icon icon="arrow-big-right" decorative /> {{ copy.staticText.projectRetarget }}</au-button>
            <au-badge variant="outline" color="neutral" pill v-if="projectedTarget !== null" role="status" aria-live="polite">{{ copy.staticText.projectedEndpoint }} {{ projectedTarget.toFixed(1) }}</au-badge>
          </div>
        </div>
      </au-card></div>
      <div class="mb-4">
        <div class="d-flex justify-end text-body-2 mb-1"><au-badge variant="soft" color="neutral" size="small" pill>{{ stiffness }}</au-badge></div>
        <LabeledSlider :label="copy.staticText.springStiffness" v-model="stiffness" :min="60" :max="500" :step="10" />
      </div>
      <div class="mb-4">
        <div class="d-flex justify-end text-body-2 mb-1"><au-badge variant="soft" color="neutral" size="small" pill>{{ damping }}</au-badge></div>
        <LabeledSlider :label="copy.staticText.springDamping" v-model="damping" :min="5" :max="60" :step="1" />
      </div>
      <div class="d-flex flex-wrap gap-2 mb-5">
        <au-button variant="secondary" @click="applySpringSettings"><au-icon icon="sliders-vertical" decorative /> {{ copy.staticText.applyPhysics }}</au-button>
        <au-button variant="secondary" @click="motion.pause()"><au-icon icon="pause" decorative /> {{ copy.staticText.pause }}</au-button>
        <au-button variant="secondary" @click="motion.resume()"><au-icon icon="play" decorative /> {{ copy.staticText.resume }}</au-button>
        <au-button variant="secondary" @click="motion.stop()"><au-icon icon="square" decorative /> {{ copy.staticText.stop }}</au-button>
      </div>
      <div class="rx-grid rx-grid--dense mb-4">
        <div class="rx-col" style="--rx-col-span: 4"><MetricTile :label="copy.staticText.position" :value="motionValue.toFixed(2)" /></div>
        <div class="rx-col" style="--rx-col-span: 4"><MetricTile :label="copy.staticText.velocity" :value="motionVelocity.toFixed(2)" /></div>
        <div class="rx-col" style="--rx-col-span: 4"><MetricTile :label="copy.staticText.state" :value="motionStateLabel" /></div>
      </div>
      <CodeBlock :template="springCode" :params="springParams" :label="copy.staticText.springStiffness" @change="scrubSpring" @reset="resetSpring" />
    </div>
  </au-card></div>
<EventLog class="mt-5" :eyebrow="copy.staticText.retargeting" :title="copy.staticText.motionEventLog" :entries="motionLogs" :empty-message="copy.staticText.retargetingAndSpringCompletionEventsWillAppearHere" @clear="motionLogs = []" />

</template>
