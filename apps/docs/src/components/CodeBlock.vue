<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { useAppStore } from '../stores/app';
import { tokenize, type CodeLanguage } from '../utils/codeTokenizer';
import { scrubDrag, scrubKey, snapScrub, clampScrub } from '../utils/scrub';
import CopyButton from './CopyButton.vue';

/**
 * Highlighted code whose numbers are controls (DESIGN-009). `template` holds `{{name}}` placeholders; each one is a
 * `role="spinbutton"` driven by `params[name]`. The snippet is generated from the same values that drive the preview,
 * so what is shown, what is copied and what runs never drift apart. No user code is ever executed.
 */
export interface ScrubParam {
  readonly value: number;
  readonly initial: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly label: string;
}

const props = withDefaults(
  defineProps<{
    template: string;
    language?: CodeLanguage;
    params?: Record<string, ScrubParam>;
    label: string;
  }>(),
  { language: 'ts', params: () => ({}) },
);
const emit = defineEmits<{ change: [name: string, value: number]; reset: [] }>();

const store = useAppStore();
const copy = computed(() => store.app.view.codeBlock);

type Segment =
  | { kind: 'code'; tokens: ReturnType<typeof tokenize> }
  | { kind: 'param'; name: string };

const segments = computed<Segment[]>(() =>
  props.template.split(/(\{\{\w+\}\})/).flatMap((part): Segment[] => {
    const match = /^\{\{(\w+)\}\}$/.exec(part);
    if (match && props.params[match[1] as string]) return [{ kind: 'param', name: match[1] as string }];
    return part ? [{ kind: 'code', tokens: tokenize(part, props.language) }] : [];
  }),
);

/** The text the visitor copies: the template with the current values. */
const resolved = computed(() =>
  props.template.replace(/\{\{(\w+)\}\}/g, (whole, name: string) => String(props.params[name]?.value ?? whole)),
);
const changed = computed(() => Object.values(props.params).some((param) => param.value !== param.initial));
const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

const announcement = ref('');
let announceTimer: number | undefined;
function announce(param: ScrubParam, value: number): void {
  window.clearTimeout(announceTimer);
  announceTimer = window.setTimeout(() => { announcement.value = `${param.label} ${value}`; }, 250);
}
onBeforeUnmount(() => window.clearTimeout(announceTimer));

function setValue(name: string, raw: number): void {
  const param = props.params[name];
  if (!param) return;
  const value = snapScrub(raw, param);
  if (value === param.value) return;
  emit('change', name, value);
  announce(param, value);
}

function onKeydown(event: KeyboardEvent, name: string): void {
  const param = props.params[name];
  if (!param) return;
  const next = scrubKey(param.value, event.key, event.shiftKey, param);
  if (next === null) return;
  event.preventDefault();
  setValue(name, next);
}

let drag: { name: string; startX: number; startValue: number; moved: boolean } | null = null;
function onPointerDown(event: PointerEvent, name: string): void {
  const param = props.params[name];
  if (!param || coarse) return;
  drag = { name, startX: event.clientX, startValue: param.value, moved: false };
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}
function onPointerMove(event: PointerEvent): void {
  const param = drag && props.params[drag.name];
  if (!drag || !param) return;
  const delta = event.clientX - drag.startX;
  if (Math.abs(delta) > 2) drag.moved = true;
  setValue(drag.name, scrubDrag(drag.startValue, delta, event.shiftKey, param));
}
function onPointerUp(): void {
  drag = null;
}
function onInput(event: Event, name: string): void {
  const param = props.params[name];
  const value = Number((event.target as HTMLInputElement).value);
  if (param && Number.isFinite(value)) setValue(name, clampScrub(value, param));
}
</script>

<template>
  <figure class="code-block">
    <pre tabindex="0" :aria-label="label"><code><template v-for="(segment, index) in segments" :key="index"><template v-if="segment.kind === 'code'"><span v-for="(token, tokenIndex) in segment.tokens" :key="tokenIndex" :class="`code-block__token code-block__token--${token.type}`">{{ token.text }}</span></template><template v-else><input
            v-if="coarse"
            class="code-block__scrub code-block__scrub--input"
            type="number"
            :value="params[segment.name]?.value"
            :min="params[segment.name]?.min"
            :max="params[segment.name]?.max"
            :step="params[segment.name]?.step"
            :aria-label="params[segment.name]?.label"
            @change="onInput($event, segment.name)"
          /><span
            v-else
            class="code-block__scrub"
            role="spinbutton"
            tabindex="0"
            :aria-label="params[segment.name]?.label"
            :aria-valuenow="params[segment.name]?.value"
            :aria-valuemin="params[segment.name]?.min"
            :aria-valuemax="params[segment.name]?.max"
            @keydown="onKeydown($event, segment.name)"
            @pointerdown="onPointerDown($event, segment.name)"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
            @pointercancel="onPointerUp"
          >{{ params[segment.name]?.value }}</span></template></template></code></pre>
    <figcaption class="code-block__footer">
      <slot name="note" />
      <au-button v-if="changed" variant="ghost" size="small" @click="emit('reset')">{{ copy.reset }}</au-button>
      <CopyButton :text="resolved" />
    </figcaption>
    <span class="visually-hidden" role="status" aria-live="polite">{{ announcement }}</span>
  </figure>
</template>

<style scoped lang="scss">
.code-block {
  margin: 0;
  min-width: 0;

  pre {
    margin: 0;
    overflow: auto;
    padding: var(--rx-space-4);
    background: var(--rx-color-canvas-inset);
    color: var(--rx-color-text);
    font-family: var(--rx-font-mono), monospace;
    font-size: var(--rx-font-size-caption);
    line-height: var(--rx-line-height-relaxed);
    tab-size: 2;
  }

  code { font: inherit; white-space: pre; }

  &__token--keyword { color: var(--rx-syntax-keyword); }
  &__token--string { color: var(--rx-syntax-string); }
  &__token--number { color: var(--rx-syntax-number); }
  &__token--comment { color: var(--rx-syntax-comment); font-style: italic; }
  &__token--punctuation { color: var(--rx-syntax-punctuation); }

  &__scrub {
    padding: 0 var(--rx-space-1);
    border-radius: var(--rx-radius-sm);
    background: rgba(var(--rx-theme-primary), 0.14);
    color: var(--rx-syntax-number);
    text-decoration: underline dotted;
    text-underline-offset: 0.2em;
    cursor: ew-resize;
    touch-action: pan-y;

    &:focus-visible { outline: var(--rx-border-width-strong) solid var(--rx-color-primary); outline-offset: var(--rx-space-0-5); }
  }

  &__scrub--input { width: 5ch; font: inherit; border: var(--rx-border-width) solid var(--rx-color-border); background: var(--rx-color-surface-sunken); }

  &__footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: var(--rx-space-2);
    padding: var(--rx-space-2) var(--rx-space-3);
  }
}
</style>
