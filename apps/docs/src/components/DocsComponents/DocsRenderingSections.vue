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
<section id="render-adapters" class="docs-anchor py-7 border-b">
    <div class="docs-section-heading">
      <au-badge variant="soft" color="secondary" pill>18</au-badge>
      <div><h2 class="text-h5 font-weight-bold mb-1">{{ copy.section['render-adapters'].title }}</h2><p>{{ copy.section['render-adapters'].subtitle }}</p></div>
    </div>
    <p class="text-body-2 text-medium-emphasis mb-4">{{ copy.section['render-adapters'].description }}</p>
    <DocsVisualExample variant="render-adapters" :code="snippets.adapters" :code-title="ui.optionalAdaptersCodeTitle" />
    <div class="mt-4"><au-alert variant="info">{{ ui.adapterNotePrefix }} <code>clearOnUnsubscribe</code> {{ ui.adapterNoteSuffix }}</au-alert></div>
  </section>

<section id="keyframes-dom" class="docs-anchor py-7 border-b">
    <div class="docs-section-heading">
      <au-badge variant="soft" color="primary" pill>19</au-badge>
      <div><h2 class="text-h5 font-weight-bold mb-1">{{ copy.section['keyframes-dom'].title }}</h2><p>{{ copy.section['keyframes-dom'].subtitle }}</p></div>
    </div>
    <p class="text-body-2 text-medium-emphasis mb-4">{{ copy.section['keyframes-dom'].description }}</p>
    <p class="text-body-2 text-medium-emphasis mb-4">{{ ui.domIntroPrefix }} <code>@re-code/flux/dom</code> {{ ui.domIntroMiddle }} <code>NodeList</code> {{ ui.domIntroSuffix }}</p>
    <DocsVisualExample variant="keyframes-dom" :code="snippets.keyframesDom" :code-title="ui.keyframesDomCodeTitle" />
    <h3 class="text-subtitle-1 font-weight-bold mt-5 mb-2">{{ ui.domAnimationBehavior }}</h3>
    <div class="docs-table docs-table--compact mb-4"><table class="docs-api-table docs-table__table">
      <thead><tr><th scope="col">{{ ui.optionBehavior }}</th><th scope="col">{{ ui.descriptionLabel }}</th></tr></thead>
      <tbody>
        <tr><td><code>properties</code></td><td>{{ ui.keyframePropertyTitle }}</td></tr>
        <tr><td>{{ ui.propertyOptionLabel }} <code>duration</code>, <code>delay</code>, <code>easing</code>, <code>repeat</code>, <code>yoyo</code></td><td>{{ ui.propertyTimingDescription }}</td></tr>
        <tr><td>{{ ui.keyframeOptionLabel }} <code>offset</code> and <code>easing</code></td><td>{{ ui.keyframeOffsetDescription }}</td></tr>
        <tr><td><code>stagger</code></td><td>{{ ui.staggerDescription }}</td></tr>
        <tr><td><code>dispose()</code></td><td>{{ ui.disposeDescription }}</td></tr>
        <tr><td>{{ ui.cssInterpolationLabel }}</td><td>{{ ui.cssInterpolationDescription }}</td></tr>
      </tbody>
    </table></div>
    <div><au-alert variant="info">{{ ui.headlessIntroPrefix }} <code>keyframes</code> {{ ui.headlessIntroMiddle }} <code>@re-code/flux</code> {{ ui.headlessIntroAnd }} <code>animate</code> {{ ui.headlessIntroOnly }}</au-alert></div>
    <p class="text-body-2 text-medium-emphasis mt-3 mb-0">{{ ui.tryKeyframesPrefix }} <RouterLink to="/api">{{ ui.tryKeyframesLink }}</RouterLink> {{ ui.tryKeyframesSuffix }}</p>
  </section>

<section id="svg-path-morph" class="docs-anchor py-7 border-b">
    <div class="docs-section-heading">
      <au-badge variant="soft" color="secondary" pill>20</au-badge>
      <div><h2 class="text-h5 font-weight-bold mb-1">{{ ui.svgMorphTitle }}</h2><p>{{ ui.svgMorphCodeTitle }}</p></div>
    </div>
    <p class="text-body-2 text-medium-emphasis mb-4">{{ ui.svgMorphDescription }}</p>
    <div class="mt-4">
    <au-card variant="outlined" padding="medium">
      <h3 slot="header" class="text-subtitle-2">{{ ui.svgMorphCodeTitle }}</h3>
        <pre class="svg-morph-code"><code>{{ snippets.svgMorph }}</code></pre>
    </au-card>
    </div>
  </section>
</template>

<style scoped lang="scss" src="../../styles/components/docs-rendering-sections.scss"></style>
