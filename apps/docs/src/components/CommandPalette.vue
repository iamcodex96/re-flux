<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useAppStore } from '../stores/app';
import { searchRows, type PaletteRow } from '../utils/paletteSearch';
import { readMotionOverride, setMotionOverride, osPrefersReducedMotion } from '../motion/pageMotion';

/**
 * DESIGN-013: the command palette. A modal `au-dialog` around a native combobox and a docs-owned listbox.
 * The index is generated at build time (`scripts/build-search-index.mjs`) and this whole component is lazy.
 */
const props = defineProps<{ token: number }>();

type Item = { id: string; kind: string; title: string; detail: string; run: () => void };

const store = useAppStore();
const copy = computed(() => store.app.view.commandPalette);
const router = useRouter();
const dialog = ref<(HTMLElement & { show: () => Promise<void>; hide: () => Promise<void> }) | null>(null);
const input = ref<HTMLInputElement | null>(null);
const query = ref('');
const active = ref(0);
const motionPaused = ref(false);
let returnFocus: Element | null = null;

/** The build-time index is its own lazy chunk: it is fetched with the palette, never with the entry. */
const rows = shallowRef<PaletteRow[]>([]);
void import('../generated/search-index.json').then((module) => { rows.value = module.default as PaletteRow[]; });

const actions = computed<Item[]>(() => {
  const paused = motionPaused.value;
  return [{
    id: 'action-motion',
    kind: copy.value.kindAction,
    title: paused ? copy.value.resumeMotion : copy.value.pauseAllMotion,
    detail: osPrefersReducedMotion() ? copy.value.osReducedMotionHint : paused ? copy.value.resumeMotionHint : copy.value.pauseAllMotionHint,
    run: () => setMotionOverride(paused ? null : 'paused'),
  }];
});

function matchesAction(item: Item): boolean {
  const needle = query.value.trim().toLowerCase();
  return !needle || `${item.title} motion pause resume`.toLowerCase().includes(needle);
}

const items = computed<Item[]>(() => {
  const found = searchRows(rows.value, query.value).map((row, index): Item => ({
    id: `result-${index}`,
    kind: row.k === 'api' ? copy.value.kindApi : copy.value.kindPage,
    title: row.t,
    detail: row.k === 'api' ? (row.s ?? row.d) : row.d,
    run: () => { void go(row); },
  }));
  const matching = actions.value.filter(matchesAction);
  // Pages and API entries rank first; actions follow, except when nothing else matches.
  return [...found, ...matching];
});

const status = computed(() => {
  const count = items.value.length;
  if (count === 0) return copy.value.noResults;
  return count === 1 ? copy.value.oneResult : copy.value.resultCount.replace('{count}', String(count));
});

watch(items, () => { active.value = 0; });

async function go(row: PaletteRow): Promise<void> {
  await close();
  await router.push({ path: row.to, state: row.k === 'api' ? { apiEntry: row.t } : {}, force: true });
}

async function close(): Promise<void> {
  await dialog.value?.hide();
}

function choose(item: Item | undefined): void {
  if (!item) return;
  if (!item.id.startsWith('result-')) void close();
  item.run();
}

function onKeydown(event: KeyboardEvent): void {
  const count = items.value.length;
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    if (count) active.value = (active.value + 1) % count;
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    if (count) active.value = (active.value - 1 + count) % count;
  } else if (event.key === 'Home' && event.ctrlKey) {
    active.value = 0;
  } else if (event.key === 'Enter') {
    event.preventDefault();
    choose(items.value[active.value]);
  }
}

async function present(): Promise<void> {
  motionPaused.value = readMotionOverride(document.documentElement) === 'paused';
  returnFocus = document.activeElement;
  query.value = '';
  await import('@re-code/aurora/overlays/au-dialog');
  await customElements.whenDefined('au-dialog');
  await dialog.value?.show();
  await nextTick();
  input.value?.focus();
}

function onClosed(): void {
  if (returnFocus instanceof HTMLElement && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
  returnFocus = null;
}

watch(() => props.token, () => { void present(); });
onMounted(() => { void present(); });
onBeforeUnmount(() => { returnFocus = null; });

const activeId = computed(() => (items.value.length ? `palette-${items.value[active.value]?.id}` : undefined));
</script>

<template>
  <au-dialog ref="dialog" :label="copy.label" light-dismiss no-close-button @au-close="onClosed">
    <div class="command-palette">
      <input
        ref="input"
        v-model="query"
        class="command-palette__input"
        type="text"
        role="combobox"
        autocomplete="off"
        spellcheck="false"
        aria-expanded="true"
        aria-controls="palette-listbox"
        aria-autocomplete="list"
        :aria-activedescendant="activeId"
        :aria-label="copy.inputLabel"
        :placeholder="copy.placeholder"
        @keydown="onKeydown"
      />
      <ul id="palette-listbox" class="command-palette__list" role="listbox" :aria-label="copy.listLabel">
        <li
          v-for="(item, index) in items"
          :id="`palette-${item.id}`"
          :key="item.id + item.title"
          class="command-palette__option"
          :class="{ 'is-active': index === active }"
          role="option"
          :aria-selected="index === active"
          @mousemove="active = index"
          @click="choose(item)"
        >
          <span class="command-palette__kind">{{ item.kind }}</span>
          <span class="command-palette__title">{{ item.title }}</span>
          <span class="command-palette__detail">{{ item.detail }}</span>
        </li>
      </ul>
      <p class="visually-hidden" role="status">{{ status }}</p>
      <p v-if="items.length === 0" class="command-palette__empty" aria-hidden="true">{{ copy.noResults }}</p>
    </div>
  </au-dialog>
</template>

<style scoped lang="scss">
.command-palette {
  display: grid;
  gap: var(--rx-space-3);
  min-width: min(36rem, calc(100vw - 4 * var(--rx-page-gutter)));
  color: var(--rx-color-text);

  &__input {
    width: 100%;
    padding: var(--rx-space-3) var(--rx-space-4);
    color: var(--rx-color-text);
    font: inherit;
    background: var(--rx-color-surface-sunken);
    border: var(--rx-border-width) solid rgba(var(--rx-border-color), 0.3);
    border-radius: var(--rx-radius-md);

    &:focus-visible { outline: 2px solid var(--rx-color-primary); outline-offset: 2px; }
  }

  &__list {
    display: grid;
    gap: var(--rx-space-1);
    max-height: 22rem;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
  }

  &__option {
    display: grid;
    grid-template-columns: 4.5rem minmax(0, 1fr);
    gap: 0 var(--rx-space-3);
    padding: var(--rx-space-2) var(--rx-space-3);
    cursor: pointer;
    border-radius: var(--rx-radius-md);

    &.is-active { background: var(--rx-color-surface-raised); outline: var(--rx-border-width) solid rgba(var(--rx-border-color), 0.3); }
  }

  &__kind { grid-row: span 2; color: var(--rx-color-text-muted); font-size: var(--rx-font-size-label); text-transform: uppercase; }
  &__title { font-weight: var(--rx-font-weight-ui); overflow-wrap: anywhere; }
  &__detail { color: var(--rx-color-text-muted); font-size: var(--rx-font-size-label); overflow-wrap: anywhere; }
  &__empty { margin: 0; color: var(--rx-color-text-muted); }
}
</style>
