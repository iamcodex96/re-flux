<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { Animation, Easings, RetargetableMotion, cubicBezier, resolveEasing, type EasingFunction, type EasingName } from '@lib';
import { vAuModel } from '../aurora/vAuModel';
import CopyButton from '../components/CopyButton.vue';
import { getSiteMotion } from '../motion/siteMotion';
import { useMotionSource } from '../motion/useMotionSource';
import { useAppStore } from '../stores/app';
import {
  cubicBezierExport,
  dampingRatio,
  dampingRegion,
  sampleSpring,
  springOptionsExport,
  toLinearEasing,
} from '../utils/motionLab';

useMotionSource({ primitive: 'RetargetableMotion', label: 'Motion design lab' });

// The tabs are Aurora parts; they load with the route, after the page has rendered. The tabs and panels are defined
// before the tablist, so it finds all of them when it upgrades (loading them in parallel races on a cold load).
onMounted(async () => {
  await Promise.all([import('@re-code/aurora/navigation/au-tab'), import('@re-code/aurora/navigation/au-tab-panel')]);
  await import('@re-code/aurora/navigation/au-tabs');
});

const appStore = useAppStore();
const copy = computed(() => appStore.app.view.motionLab);
const site = getSiteMotion();
const reduced = ref(site.snapshot.reducedMotion);
const siteSubscription = site.state$.subscribe((state) => {
  reduced.value = state.reducedMotion;
});
const tab = ref<'curve' | 'spring'>('curve');

function onTabChange(event: Event): void {
  const detail = (event as CustomEvent<{ value?: string; selected?: string }>).detail;
  const next = detail?.value ?? detail?.selected;
  if (next === 'curve' || next === 'spring') tab.value = next;
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
const round2 = (value: number): number => Math.round(value * 100) / 100;

/* ------------------------------------------------------------------ Curve tab */
const names = Object.keys(Easings) as EasingName[];
const preset = ref<'custom' | EasingName>('custom');
const bezier = ref({ x1: 0.42, y1: 0, x2: 0.58, y2: 1 });
const easing = computed<EasingFunction>(() =>
  preset.value === 'custom'
    ? cubicBezier(bezier.value.x1, bezier.value.y1, bezier.value.x2, bezier.value.y2)
    : resolveEasing(preset.value),
);
const eased = ref(0);
let animation: Animation | null = null;

function playCurve(): void {
  animation?.stop();
  animation = null;
  if (reduced.value) {
    eased.value = 1;
    return;
  }
  animation = new Animation({
    duration: 1400,
    easing: easing.value,
    onUpdate: (_progress, easedProgress) => {
      eased.value = easedProgress;
    },
  });
  animation.play();
}

// The plot of the curve itself: x 0..1 maps to 10..90, y -0.5..1.5 maps to 90..10.
const px = (x: number): number => 10 + x * 80;
const py = (y: number): number => 90 - (y + 0.5) * 40;
const curvePath = computed(() => {
  const { x1, y1, x2, y2 } = bezier.value;
  return `M ${px(0)} ${py(0)} C ${px(x1)} ${py(y1)}, ${px(x2)} ${py(y2)}, ${px(1)} ${py(1)}`;
});
const presetPlot = computed(() =>
  Array.from({ length: 41 }, (_, index) => `${px(index / 40)},${py(easing.value(index / 40))}`).join(' '),
);

const editor = ref<SVGSVGElement | null>(null);
let draggedHandle: 1 | 2 | null = null;

function setHandle(handle: 1 | 2, x: number, y: number): void {
  const nextX = round2(clamp(x, 0, 1));
  const nextY = round2(clamp(y, -0.5, 1.5));
  preset.value = 'custom';
  bezier.value = handle === 1 ? { ...bezier.value, x1: nextX, y1: nextY } : { ...bezier.value, x2: nextX, y2: nextY };
}

function onHandleDown(event: PointerEvent, handle: 1 | 2): void {
  draggedHandle = handle;
  (event.currentTarget as Element).setPointerCapture(event.pointerId);
}
function onHandleMove(event: PointerEvent): void {
  if (!draggedHandle || !editor.value) return;
  const box = editor.value.getBoundingClientRect();
  const x = ((event.clientX - box.left) / box.width) * 100;
  const y = ((event.clientY - box.top) / box.height) * 100;
  setHandle(draggedHandle, (x - 10) / 80, (90 - y) / 40 - 0.5);
}
function onHandleUp(): void {
  draggedHandle = null;
}
function onHandleKey(event: KeyboardEvent, handle: 1 | 2): void {
  const step = event.shiftKey ? 0.1 : 0.01;
  const point = handle === 1 ? { x: bezier.value.x1, y: bezier.value.y1 } : { x: bezier.value.x2, y: bezier.value.y2 };
  let { x, y } = point;
  if (event.key === 'ArrowRight') x += step;
  else if (event.key === 'ArrowLeft') x -= step;
  else if (event.key === 'ArrowUp') y += step;
  else if (event.key === 'ArrowDown') y -= step;
  else return;
  event.preventDefault();
  setHandle(handle, x, y);
}
function onRange(handle: 1 | 2, axis: 'x' | 'y', event: Event): void {
  const value = Number((event.target as HTMLInputElement).value);
  const point = handle === 1 ? { x: bezier.value.x1, y: bezier.value.y1 } : { x: bezier.value.x2, y: bezier.value.y2 };
  setHandle(handle, axis === 'x' ? value : point.x, axis === 'y' ? value : point.y);
}

const bezierText = computed(() =>
  preset.value === 'custom'
    ? cubicBezierExport(bezier.value.x1, bezier.value.y1, bezier.value.x2, bezier.value.y2)
    : `'${preset.value}'`,
);
const cssBezier = computed(
  () => `cubic-bezier(${bezier.value.x1}, ${bezier.value.y1}, ${bezier.value.x2}, ${bezier.value.y2})`,
);

// The canvas preview follows the same eased value as the DOM and SVG previews.
const canvas = ref<HTMLCanvasElement | null>(null);
function drawCanvas(): void {
  const context = canvas.value?.getContext('2d');
  if (!context || !canvas.value) return;
  const { width, height } = canvas.value;
  context.clearRect(0, 0, width, height);
  context.fillStyle = getComputedStyle(canvas.value).color;
  const draw = (at: number, alpha: number): void => {
    context.globalAlpha = alpha;
    context.beginPath();
    context.arc(12 + at * (width - 24), height / 2, 6, 0, Math.PI * 2);
    context.fill();
  };
  if (reduced.value) {
    draw(0, 0.35);
    draw(1, 1);
  } else draw(clamp(eased.value, -0.2, 1.2), 1);
  context.globalAlpha = 1;
}
watch([eased, reduced, canvas, tab], drawCanvas, { flush: 'post' });

/* ------------------------------------------------------------------ Spring tab */
const stiffness = ref(260);
const damping = ref(30);
const spring = computed(() => ({ stiffness: stiffness.value, damping: damping.value, mass: 1 }));
const ratio = computed(() => dampingRatio(spring.value));
const region = computed(() => dampingRegion(ratio.value));
const ratioText = computed(() =>
  copy.value.ratioText.replace('{ratio}', ratio.value.toFixed(2)).replace('{region}', copy.value[region.value]),
);
const sampled = computed(() => sampleSpring(spring.value));
const plot = computed(() => {
  const { samples, durationMs } = sampled.value;
  const peak = Math.max(1.2, ...samples.map((sample) => sample.value));
  const stride = Math.max(1, Math.floor(samples.length / 120));
  return samples
    .filter((_, index) => index % stride === 0)
    .map((sample) => `${(sample.timeMs / Math.max(1, durationMs)) * 100},${48 - (sample.value / peak) * 44}`)
    .join(' ');
});
const springOptionsText = computed(() => springOptionsExport(spring.value));
const linear = computed(() => toLinearEasing(spring.value, 40));
const linearSupported = typeof CSS !== 'undefined' && CSS.supports?.('transition-timing-function', 'linear(0, 1)');

// ζ-pad: stiffness 60..500 on x, damping 5..60 on y. The critical-damping curve splits the plane in two regions.
const padX = (value: number): number => ((value - 60) / 440) * 100;
const padY = (value: number): number => 100 - ((value - 5) / 55) * 100;
const criticalLine = computed(() =>
  Array.from({ length: 23 }, (_, index) => {
    const k = 60 + (index / 22) * 440;
    return `${padX(k)},${padY(clamp(2 * Math.sqrt(k), 5, 60))}`;
  }).join(' '),
);
const overdampedArea = computed(() => `0,0 100,0 ${criticalLine.value.split(' ').reverse().join(' ')}`);
const underdampedArea = computed(() => `0,100 100,100 ${criticalLine.value.split(' ').reverse().join(' ')}`);
const pad = ref<SVGSVGElement | null>(null);
let puckDown = false;

function setSpring(nextStiffness: number, nextDamping: number): void {
  stiffness.value = Math.round(clamp(nextStiffness, 60, 500));
  damping.value = Math.round(clamp(nextDamping, 5, 60));
}
function onPuckDown(event: PointerEvent): void {
  puckDown = true;
  (event.currentTarget as Element).setPointerCapture(event.pointerId);
}
function onPuckMove(event: PointerEvent): void {
  if (!puckDown || !pad.value) return;
  const box = pad.value.getBoundingClientRect();
  const x = clamp((event.clientX - box.left) / box.width, 0, 1);
  const y = clamp((event.clientY - box.top) / box.height, 0, 1);
  setSpring(60 + x * 440, 5 + (1 - y) * 55);
}
function onPuckUp(): void {
  puckDown = false;
}
function onPuckKey(event: KeyboardEvent): void {
  const big = event.shiftKey ? 10 : 1;
  if (event.key === 'ArrowRight') setSpring(stiffness.value + 10 * big, damping.value);
  else if (event.key === 'ArrowLeft') setSpring(stiffness.value - 10 * big, damping.value);
  else if (event.key === 'ArrowUp') setSpring(stiffness.value, damping.value + big);
  else if (event.key === 'ArrowDown') setSpring(stiffness.value, damping.value - big);
  else return;
  event.preventDefault();
}

// The live spring: dragging the puck or a range input retargets it in flight.
const springMotion = shallowRef<RetargetableMotion | null>(null);
const springValue = ref(0);
const springTarget = ref(0);
let valueSubscription: { unsubscribe(): void } | null = null;

function ensureSpring(): RetargetableMotion {
  if (!springMotion.value) {
    const motion = new RetargetableMotion({ initialValue: 0, ...spring.value });
    valueSubscription = motion.value$.subscribe((value) => {
      springValue.value = value;
    });
    springMotion.value = motion;
  }
  return springMotion.value;
}
function pluck(): void {
  springTarget.value = springTarget.value === 1 ? 0 : 1;
  if (reduced.value) {
    springValue.value = springTarget.value;
    return;
  }
  ensureSpring().to(springTarget.value, { stiffness: stiffness.value, damping: damping.value });
}
watch([stiffness, damping], () => {
  if (springMotion.value && !reduced.value) {
    springMotion.value.to(springTarget.value, { stiffness: stiffness.value, damping: damping.value });
  }
});
watch(reduced, (isReduced) => {
  if (isReduced) {
    springMotion.value?.stop();
    springValue.value = springTarget.value;
    eased.value = 1;
  }
});

onBeforeUnmount(() => {
  siteSubscription.unsubscribe();
  animation?.stop();
  valueSubscription?.unsubscribe();
  springMotion.value?.dispose();
});
</script>

<template>
  <div class="playground-route playground-route--easings">
    <div class="rx-grid" style="align-items: start">
      <div class="rx-col" style="--rx-col-span: 12">
        <div class="h-100"><au-card variant="outlined" padding="none">
          <div class="rx-card__body p-4 p-md-5 motion-lab">
            <au-tabs :aria-label="copy.label" :selected="tab" @au-tab-change="onTabChange">
              <au-tab slot="tab" value="curve">{{ copy.curveTab }}</au-tab>
              <au-tab slot="tab" value="spring">{{ copy.springTab }}</au-tab>

              <au-tab-panel value="curve">
                <div class="motion-lab__grid">
                  <div class="motion-lab__editor">
                    <svg ref="editor" class="motion-lab__plot" viewBox="0 0 100 100" role="group" :aria-label="copy.label">
                      <rect x="10" :y="py(1)" width="80" :height="py(0) - py(1)" class="motion-lab__unit" />
                      <polyline :points="presetPlot" class="motion-lab__preset" v-if="preset !== 'custom'" />
                      <template v-else>
                        <line :x1="px(0)" :y1="py(0)" :x2="px(bezier.x1)" :y2="py(bezier.y1)" class="motion-lab__arm" />
                        <line :x1="px(1)" :y1="py(1)" :x2="px(bezier.x2)" :y2="py(bezier.y2)" class="motion-lab__arm" />
                        <path :d="curvePath" class="motion-lab__curve" />
                        <circle
                          v-for="handle in ([1, 2] as const)"
                          :key="handle"
                          class="motion-lab__handle"
                          :cx="px(handle === 1 ? bezier.x1 : bezier.x2)"
                          :cy="py(handle === 1 ? bezier.y1 : bezier.y2)"
                          r="3.2"
                          tabindex="0"
                          role="slider"
                          :aria-label="handle === 1 ? copy.handleOne : copy.handleTwo"
                          :aria-valuetext="copy.handleValue.replace('{x}', String(handle === 1 ? bezier.x1 : bezier.x2)).replace('{y}', String(handle === 1 ? bezier.y1 : bezier.y2))"
                          :aria-valuenow="handle === 1 ? bezier.x1 : bezier.x2"
                          aria-valuemin="0"
                          aria-valuemax="1"
                          @keydown="onHandleKey($event, handle)"
                          @pointerdown="onHandleDown($event, handle)"
                          @pointermove="onHandleMove"
                          @pointerup="onHandleUp"
                          @pointercancel="onHandleUp"
                        />
                      </template>
                    </svg>
                    <div class="motion-lab__ranges">
                      <label>x1 <input class="rx-range__input" type="range" min="0" max="1" step="0.01" :value="bezier.x1" @input="onRange(1, 'x', $event)" /></label>
                      <label>y1 <input class="rx-range__input" type="range" min="-0.5" max="1.5" step="0.01" :value="bezier.y1" @input="onRange(1, 'y', $event)" /></label>
                      <label>x2 <input class="rx-range__input" type="range" min="0" max="1" step="0.01" :value="bezier.x2" @input="onRange(2, 'x', $event)" /></label>
                      <label>y2 <input class="rx-range__input" type="range" min="-0.5" max="1.5" step="0.01" :value="bezier.y2" @input="onRange(2, 'y', $event)" /></label>
                    </div>
                    <au-select :label="copy.preset" v-au-model.change="[preset, (next: unknown) => (preset = next as typeof preset)]">
                      <option value="custom">{{ copy.custom }}</option>
                      <option v-for="name in names" :key="name" :value="name">{{ name }}</option>
                    </au-select>
                  </div>
                  <div class="motion-lab__previews">
                    <au-button variant="primary" size="small" @click="playCurve"><au-icon icon="play" decorative /> {{ copy.play }}</au-button>
                    <p v-if="reduced" class="motion-lab__note" role="status">{{ copy.staticPoses }}</p>
                    <div class="motion-lab__preview" :aria-label="copy.previewDom" role="img">
                      <span class="motion-lab__label">{{ copy.previewDom }}</span>
                      <div class="motion-lab__track">
                        <span v-if="reduced" class="motion-lab__dot motion-lab__dot--ghost" style="left: 0%" />
                        <span class="motion-lab__dot" :style="{ left: `${(reduced ? 1 : clamp(eased, -0.2, 1.2)) * 100}%` }" />
                      </div>
                    </div>
                    <div class="motion-lab__preview" :aria-label="copy.previewSvg" role="img">
                      <span class="motion-lab__label">{{ copy.previewSvg }}</span>
                      <svg viewBox="0 0 200 40" class="motion-lab__svg" aria-hidden="true">
                        <path d="M10 30 C 60 0, 140 60, 190 10" pathLength="1" class="motion-lab__path-ghost" />
                        <path d="M10 30 C 60 0, 140 60, 190 10" pathLength="1" class="motion-lab__path" stroke-dasharray="1" :stroke-dashoffset="1 - clamp(reduced ? 1 : eased, 0, 1)" />
                      </svg>
                    </div>
                    <div class="motion-lab__preview" :aria-label="copy.previewCanvas" role="img">
                      <span class="motion-lab__label">{{ copy.previewCanvas }}</span>
                      <canvas ref="canvas" width="200" height="40" class="motion-lab__canvas" aria-hidden="true" />
                    </div>
                    <h3 class="motion-lab__subtitle">{{ copy.exportTitle }}</h3>
                    <div class="motion-lab__export"><code data-export="bezier">{{ bezierText }}</code><CopyButton :text="bezierText" /></div>
                    <div class="motion-lab__export" v-if="preset === 'custom'"><code>{{ cssBezier }}</code><CopyButton :text="cssBezier" /></div>
                  </div>
                </div>
              </au-tab-panel>

              <au-tab-panel value="spring">
                <div class="motion-lab__grid">
                  <div class="motion-lab__editor">
                    <svg ref="pad" class="motion-lab__pad" viewBox="0 0 100 100" preserveAspectRatio="none" role="group" :aria-label="copy.padLabel">
                      <polygon :points="overdampedArea" class="motion-lab__band motion-lab__band--over" />
                      <polygon :points="underdampedArea" class="motion-lab__band motion-lab__band--under" />
                      <polyline :points="criticalLine" class="motion-lab__critical" />
                      <circle
                        class="motion-lab__puck"
                        :cx="padX(stiffness)"
                        :cy="padY(damping)"
                        r="3.4"
                        tabindex="0"
                        role="slider"
                        :aria-label="copy.padLabel"
                        :aria-valuetext="`${copy.stiffness} ${stiffness}, ${copy.damping} ${damping}`"
                        :aria-valuenow="stiffness"
                        aria-valuemin="60"
                        aria-valuemax="500"
                        @keydown="onPuckKey"
                        @pointerdown="onPuckDown"
                        @pointermove="onPuckMove"
                        @pointerup="onPuckUp"
                        @pointercancel="onPuckUp"
                      />
                    </svg>
                    <div class="motion-lab__regions" aria-hidden="true"><span>{{ copy.overdamped }}</span><span>{{ copy.critical }}</span><span>{{ copy.underdamped }}</span></div>
                    <p class="motion-lab__hint">{{ copy.padHint }}</p>
                    <label class="motion-lab__field">{{ copy.stiffness }} <output data-spring="stiffness">{{ stiffness }}</output>
                      <input class="rx-range__input" type="range" min="60" max="500" step="1" :value="stiffness" @input="stiffness = Number(($event.target as HTMLInputElement).value)" />
                    </label>
                    <label class="motion-lab__field">{{ copy.damping }} <output data-spring="damping">{{ damping }}</output>
                      <input class="rx-range__input" type="range" min="5" max="60" step="1" :value="damping" @input="damping = Number(($event.target as HTMLInputElement).value)" />
                    </label>
                    <p class="motion-lab__ratio" data-spring-ratio>{{ ratioText }}</p>
                  </div>
                  <div class="motion-lab__previews">
                    <au-button variant="primary" size="small" @click="pluck"><au-icon icon="zap" decorative /> {{ copy.pluck }}</au-button>
                    <p v-if="reduced" class="motion-lab__note" role="status">{{ copy.staticPoses }}</p>
                    <div class="motion-lab__preview" :aria-label="copy.previewDom" role="img">
                      <span class="motion-lab__label">{{ copy.previewDom }}</span>
                      <div class="motion-lab__track">
                        <span v-if="reduced" class="motion-lab__dot motion-lab__dot--ghost" style="left: 0%" />
                        <span class="motion-lab__dot" :style="{ left: `${clamp(springValue, -0.3, 1.4) * 100}%` }" />
                      </div>
                    </div>
                    <svg viewBox="0 0 100 50" class="motion-lab__response" role="img" :aria-label="`${copy.plotLabel}. ${copy.duration.replace('{ms}', String(sampled.durationMs))}`" preserveAspectRatio="none">
                      <polyline :points="plot" fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke" />
                    </svg>
                    <p class="motion-lab__hint">{{ copy.duration.replace('{ms}', String(sampled.durationMs)) }}</p>
                    <h3 class="motion-lab__subtitle">{{ copy.exportTitle }}</h3>
                    <div class="motion-lab__export"><code data-export="spring">{{ springOptionsText }}</code><CopyButton :text="springOptionsText" /></div>
                    <div class="motion-lab__export" v-if="linearSupported"><code data-export="linear">{{ linear.css }}</code><CopyButton :text="`${linear.durationMs}ms ${linear.css}`" /></div>
                    <p v-else class="motion-lab__hint">{{ copy.linearSupport }}</p>
                  </div>
                </div>
              </au-tab-panel>
            </au-tabs>
          </div>
        </au-card></div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" src="../styles/components/motion-lab.scss"></style>
