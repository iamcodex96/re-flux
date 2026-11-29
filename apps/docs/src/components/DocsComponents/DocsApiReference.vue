<script setup lang="ts">
import { debounce } from '@re-code/basics/function/debounce';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useAppStore } from '../../stores/app';

type ApiCategory = 'core' | 'values' | 'composition' | 'physics' | 'streams' | 'gestures' | 'timing' | 'lifecycle' | 'scheduler' | 'utilities' | 'steering';
type ApiCategoryFilter = 'all' | ApiCategory;
type ApiCategoryOption = { value: ApiCategoryFilter; label: string };
type ApiEntry = { name: string; exportName: string; signature: string; result: string; category: ApiCategory; description: string; importPath: string };
const appStore = useAppStore();
const copy = computed(() => appStore.app.view.docs);
const text = computed(() => copy.value.apiReference);
const query = ref('');
/** The query the table filters by: it follows the input once typing pauses, so the count is announced once. */
const appliedQuery = ref('');
const QUERY_DEBOUNCE_MS = 150;
const applyQuery = debounce((value: string) => {
  appliedQuery.value = value;
}, QUERY_DEBOUNCE_MS);
watch(query, (value) => applyQuery(value));
const category = ref<ApiCategoryFilter>('all');
const categories = computed(() => text.value.categories as ApiCategoryOption[]);
const entries = computed(() => text.value.entries as ApiEntry[]);

function getCategoryLabel(categoryKey: ApiEntry['category']): string {
  return categories.value.find((item) => item.value === categoryKey)?.label ?? categoryKey;
}

const filteredEntries = computed(() => entries.value.filter((entry) => (category.value === 'all' || entry.category === category.value)
  && `${entry.name} ${entry.signature} ${entry.description} ${getCategoryLabel(entry.category)}`.toLowerCase().includes(appliedQuery.value.trim().toLowerCase())));
const copiedName = ref('');
const router = useRouter();
let removeAfterEach: (() => void) | undefined;

/** DESIGN-013: the command palette hands over an entry through router state, never a hash. */
function applyPreselectedEntry(): void {
  const name: unknown = (window.history.state as { apiEntry?: unknown } | null)?.apiEntry;
  if (typeof name !== 'string' || !name) return;
  category.value = 'all';
  query.value = name;
  appliedQuery.value = name;
  void nextTick(() => document.getElementById('api-operators')?.scrollIntoView({ block: 'start' }));
}

onMounted(() => {
  applyPreselectedEntry();
  removeAfterEach = router.afterEach(applyPreselectedEntry);
});
let copyFeedbackTimeout: number | undefined;

async function copyImport(entry: ApiEntry): Promise<void> {
  try {
    await navigator.clipboard.writeText(`import { ${entry.exportName} } from '${entry.importPath}';`);
    copiedName.value = entry.name;
    window.clearTimeout(copyFeedbackTimeout);
    copyFeedbackTimeout = window.setTimeout(() => { copiedName.value = ''; }, 1400);
  } catch {
    copiedName.value = '';
  }
}

onBeforeUnmount(() => {
  removeAfterEach?.();
  window.clearTimeout(copyFeedbackTimeout);
  applyQuery.cancel();
});
</script>

<template>
  <div class="docs-api-reference">
    <section id="api-surface" class="docs-anchor docs-api-reference__intro">
      <div class="docs-section-heading"><span class="docs-section-heading__icon"><au-icon icon="square-function" decorative style="font-size: 22px" /></span><div><p class="docs-section-eyebrow">{{ text.eyebrow }}</p><h2>{{ text.title }}</h2></div></div>
      <p class="docs-section-intro">{{ text.description }}</p>
      <div class="docs-api-reference__notice"><au-icon icon="info" decorative style="font-size: 18px" /><p>{{ text.importNotice }}</p></div>
    </section>

    <section id="api-operators" class="docs-anchor docs-api-reference__catalog">
      <div class="docs-api-reference__toolbar">
        <label class="docs-api-reference__search"><au-icon icon="search" decorative style="font-size: 18px" /><span class="visually-hidden">{{ text.searchLabel }}</span><input v-model="query" type="search" :placeholder="text.searchPlaceholder" /></label>
        <div class="docs-api-reference__filters" role="group" :aria-label="text.categoryFilterLabel">
          <button v-for="item in categories" :key="item.value" type="button" :class="{ 'is-active': category === item.value }" :aria-pressed="category === item.value" @click="category = item.value">{{ item.label }}</button>
        </div>
      </div>
      <p class="visually-hidden" role="status" aria-live="polite">{{ copiedName ? `${text.importCopied}: ${copiedName}` : '' }}</p>

      <div class="docs-api-table-shell">
        <table class="docs-api-reference__table">
          <thead><tr><th>{{ text.operatorColumn }}</th><th>{{ text.signatureColumn }}</th><th>{{ text.returnColumn }}</th><th>{{ text.categoryColumn }}</th><th><span class="visually-hidden">{{ text.copyColumn }}</span></th></tr></thead>
          <tbody>
            <tr v-for="entry in filteredEntries" :key="entry.name">
              <td><code class="docs-api-reference__name">{{ entry.name }}</code></td>
              <td><code class="docs-api-reference__signature">{{ entry.signature }}</code><p>{{ entry.description }}</p></td>
              <td><code class="docs-api-reference__return">{{ entry.result }}</code></td>
              <td><span class="docs-api-reference__category" :class="`docs-api-reference__category--${entry.category}`">{{ getCategoryLabel(entry.category) }}</span></td>
              <td><button class="docs-api-reference__copy" type="button" :aria-label="`${text.copyImportFor} ${entry.name}`" @click="copyImport(entry)"><au-icon :icon="copiedName === entry.name ? 'check' : 'copy'" decorative style="font-size: 15px" /></button></td>
            </tr>
            <tr v-if="filteredEntries.length === 0"><td colspan="5" class="docs-api-reference__empty">{{ text.noResults }}</td></tr>
          </tbody>
        </table>
      </div>
      <p class="docs-api-reference__footer"><span role="status">{{ filteredEntries.length }} {{ text.entriesLabel }}</span> · {{ text.adapterNote }} <RouterLink to="/docs/rendering">{{ text.renderingAdaptersLink }}</RouterLink></p>
    </section>
  </div>
</template>
