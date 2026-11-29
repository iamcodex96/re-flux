<script setup lang="ts">
import { computed } from 'vue';
import { useAppStore } from '../../stores/app';
import DocsVisualExample from './DocsVisualExample.vue';

const appStore = useAppStore();
const copy = computed(() => appStore.app.view.docs);
const ui = computed(() => copy.value.ui);
const snippets = computed(() => copy.value.snippets);
</script>

<template>
  <section id="reactivity" class="docs-anchor py-7 border-b">
    <div class="docs-section-heading">
      <au-badge variant="soft" color="primary" pill>07</au-badge>
      <div><h2 class="text-h5 font-weight-bold mb-1">{{ copy.section.reactivity.title }}</h2><p>{{ copy.section.reactivity.subtitle }}</p></div>
    </div>
    <p class="text-body-2 text-medium-emphasis mb-4">{{ copy.section.reactivity.description }}</p>
    <DocsVisualExample variant="reactivity" :code="snippets.reactivity" :code-title="ui.typescriptRxjsLabel" />
    <div class="mt-4"><au-alert variant="info">{{ ui.stopRejectsPromisePrefix }} <code>stop()</code> {{ ui.stopRejectsPromiseSuffix }} <code>Error('Animation stopped before completion')</code>. {{ ui.stopRejectsPromiseFinal }}</au-alert></div>
  </section>

  <section id="await-example" class="docs-anchor py-7 border-b">
    <div class="docs-section-heading">
      <au-badge variant="soft" color="primary" pill>13</au-badge>
      <div><h2 class="text-h5 font-weight-bold mb-1">{{ copy.section['await-example'].title }}</h2><p>{{ copy.section['await-example'].subtitle }}</p></div>
    </div>
    <p class="text-body-2 text-medium-emphasis mb-4">{{ copy.section['await-example'].description }}</p>
    <DocsVisualExample variant="await" :code="snippets.await" :code-title="ui.asyncAwaitCodeTitle" />
    <div class="mt-4"><au-alert variant="info">{{ ui.promiseRejectionPrefix }} <code>unhandledrejection</code>, {{ ui.promiseRejectionMiddle }} <code>catch</code>.</au-alert></div>
  </section>

  <section id="easings" class="docs-anchor py-7 border-b">
    <div class="docs-section-heading">
      <au-badge variant="soft" color="primary" pill>08</au-badge>
      <div><h2 class="text-h5 font-weight-bold mb-1">{{ copy.section.easings.title }}</h2><p>{{ copy.section.easings.subtitle }}</p></div>
    </div>
    <p class="text-body-2 text-medium-emphasis mb-4">{{ copy.section.easings.description }}</p>
    <DocsVisualExample variant="easing" :code="snippets.easing" :code-title="ui.easingCodeTitle" />
    <p class="text-body-2 text-medium-emphasis mt-3">{{ ui.compareAllCurves }} <RouterLink to="/easings">{{ ui.openEasingsPlayground }}</RouterLink>.</p>
  </section>

  <section id="easing-gallery" class="docs-anchor py-7 border-b">
    <div class="docs-section-heading">
      <au-badge variant="soft" color="primary" pill>14</au-badge>
      <div><h2 class="text-h5 font-weight-bold mb-1">{{ copy.section['easing-gallery'].title }}</h2><p>{{ copy.section['easing-gallery'].subtitle }}</p></div>
    </div>
    <p class="text-body-2 text-medium-emphasis mb-4">{{ copy.section['easing-gallery'].description }}</p>
    <DocsVisualExample variant="easing-gallery" :code="snippets.easingGallery" :code-title="ui.customEasingCodeTitle" />
  </section>
</template>
