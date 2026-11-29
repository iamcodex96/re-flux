<script setup lang="ts">
import { computed } from 'vue';
import { RouterView, useRoute } from 'vue-router';
import PageHeader from '../components/PageHeader.vue';
import { useAppStore } from '../stores/app';
import { registerContentParts } from '../aurora/register-content';

void registerContentParts();

const appStore = useAppStore();
const copy = computed(() => appStore.app.view.visualShowcase);

const route = useRoute();
const panels = computed(() => [
  { id: 'svg', name: 'visuals-svg', title: copy.value.staticText.svgAndGeometry, subtitle: copy.value.staticText.pathsMorphingAndFilters, icon: 'spline-pointer' },
  { id: 'shaders', name: 'visuals-shaders', title: copy.value.staticText.webglAndShaders, subtitle: copy.value.staticText.fragmentShaderStudies, icon: 'sparkles' },
  { id: 'canvas', name: 'visuals-canvas', title: copy.value.staticText.canvasAndData, subtitle: copy.value.staticText.particlesWavesAndSpectra, icon: 'chart-spline' },
  { id: 'interactions', name: 'visuals-interactions', title: copy.value.staticText.domAndInteractions, subtitle: copy.value.staticText.countersDragAndLayout, icon: 'pointer' },
  { id: 'scroll', name: 'visuals-scroll', title: copy.value.staticText.scrollMotion, subtitle: copy.value.staticText.triggersAndTimelineScrubbing, icon: 'square-arrow-down' },
] as const);
const activePanel = computed(() => panels.value.find((panel) => panel.name === route.name) ?? panels.value[0]!);
const pageTitle = computed(() => activePanel.value.title);
const pageDescription = computed(() => activePanel.value.subtitle);
</script>

<template>
  <RouterView v-if="route.name === 'visuals-home'" />
  <div class="rx-container visual-lab py-8 py-md-12" style="max-width: 1240px" v-else>
    <PageHeader
      :eyebrow="copy.staticText.playgroundVisualLab"
      :title="copy.staticText.beyondMovement"
      :description="copy.staticText.exploreHowOneReactiveEngineCanDriveGeometryPixelsTypographyInteractionsAndScrollLinkedScenesChooseACategoryToLoadOnlyTheDemonstrationsYouWantToInspect"
    />

    <div class="visual-lab__intro mb-8">
      <div>
        <div class="text-overline text-primary mb-2">{{ copy.staticText.oneReactiveEngineManyKindsOfOutput }}</div>
        <h2 class="text-h4 font-weight-bold mb-3">{{ copy.staticText.motionIsOnlyTheBeginning }}</h2>
        <p class="text-body-1 text-medium-emphasis mb-0">{{ copy.staticText.everyCategoryOwnsItsAnimationLifecycleChangingTheRouteTearsDownItsSubscriptionsObserversAndBrowserResourcesBeforeMountingTheNextCollectionOfScenes }}</p>
      </div>
      <div class="visual-lab__stats">
        <div><strong>{{ copy.staticText.svg }}</strong><span>{{ copy.staticText.morphLiquidFilters }}</span></div>
        <div><strong>{{ copy.staticText.canvas }}</strong><span>{{ copy.staticText.particles3dGeometry }}</span></div>
        <div><strong>{{ copy.staticText.dom }}</strong><span>{{ copy.staticText.gesturesLayout }}</span></div>
      </div>
    </div>

    <div class="rx-grid visual-lab__layout">
      <div class="rx-col" style="--rx-col-span: 12; --rx-col-md: 3; --rx-col-lg: 3">
        <div class="visual-lab-nav"><au-card variant="outlined" padding="none">
          <div class="rx-card__title px-4 pt-4 pb-2 text-subtitle-1 font-weight-bold">{{ copy.staticText.visualLab }}</div>
          <div class="rx-card__subtitle px-4 pb-3">{{ copy.staticText.chooseASceneGroup }}</div>
          <hr class="rx-divider" />
          <ul class="rx-list rx-list--nav pa-2" :aria-label="copy.staticText.visualLabCategories">
            <li v-for="panel in panels" :key="panel.id">
              <RouterLink
                :to="{ name: panel.name }"
                class="rx-list__item rx-list__link"
                :class="{ 'is-active': route.name === panel.name }"
                :aria-current="route.name === panel.name ? 'page' : undefined"
              >
                <au-icon :icon="panel.icon as never" decorative />
                <span class="rx-list__content">
                  <span class="rx-list__title">{{ panel.title }}</span>
                  <span class="rx-list__subtitle">{{ panel.subtitle }}</span>
                </span>
              </RouterLink>
            </li>
          </ul>
          <hr class="rx-divider" />
          <div class="pa-4 text-caption text-medium-emphasis">
            <au-icon :icon="copy.staticText.mdiCircle as never" decorative style="font-size: 14px; margin-inline-end: 0.25rem; color: var(--rx-color-success, currentColor)" fill="currentColor" />
            {{ copy.staticText.showingCategoryOnly.replace('{category}', activePanel.title.toLowerCase()) }}
          </div>
        </au-card></div>
      </div>

      <div class="rx-col" style="--rx-col-span: 12; --rx-col-md: 9; --rx-col-lg: 9">
        <div class="visual-lab__panel-heading mb-4">
          <div>
            <div class="text-overline text-primary">{{ copy.staticText.selectedCategory }}</div>
            <h2 class="text-h5 font-weight-bold">{{ pageTitle }}</h2>
            <p class="text-body-2 text-medium-emphasis mb-0">{{ pageDescription }}</p>
          </div>
          <au-badge variant="soft" color="primary" size="small" pill>{{ panels.findIndex((panel) => panel.name === route.name) + 1 }} / {{ panels.length }}</au-badge>
        </div>
        <RouterView />
      </div>
    </div>

    <div class="visual-footer mt-8"><au-card variant="surface" padding="none">
      <div class="rx-card__body pa-5 pa-md-7 d-flex flex-column flex-md-row align-start align-md-center justify-space-between ga-5">
        <div>
          <div class="text-overline mb-2">{{ copy.staticText.thePointOfReFlux }}</div>
          <h2 class="text-h5 font-weight-bold mb-2">{{ copy.staticText.oneReactiveFoundationManyRenderingPossibilities }}</h2>
          <p class="text-body-2 text-medium-emphasis mb-0">{{ copy.staticText.gesturesScrollTimelinesAndPhysicsCanFeedTheSameDomSvgCanvasOrThreeJsLayer }}</p>
        </div>
        <au-button variant="primary" href="#/docs">{{ copy.staticText.exploreTheApi }} <au-icon icon="arrow-right" decorative /></au-button>
      </div>
    </au-card></div>
  </div>
</template>
