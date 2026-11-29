<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import { useAppStore } from '../stores/app';
import { vAuModel } from '../aurora/vAuModel';
import type { QualityOverride, QualityReason, QualityTier } from '../motion/qualityGovernor';

/**
 * The quality control of a scene (DESIGN-005): a button whose label carries the tier, a popover with the choices, and a
 * polite status line that says when the site lowered the quality by itself (at most once every 10 seconds).
 */
const props = defineProps<{ tier: QualityTier; reason: QualityReason; override: QualityOverride }>();
const emit = defineEmits<{ select: [override: QualityOverride] }>();

const ANNOUNCE_GAP_MS = 10_000;
const appStore = useAppStore();
const copy = computed(() => appStore.app.view.qualityChip);
const popoverId = useId();
const status = ref('');
let lastAnnouncedAt = Number.NEGATIVE_INFINITY;
let clearTimer: number | undefined;

const label = computed(() =>
  props.tier === 0 ? copy.value.staticLabel : copy.value.tierLabel.replace('{tier}', String(props.tier)),
);
const choice = computed({
  get: () => props.override,
  set: (value: QualityOverride) => emit('select', value),
});

// Only an automatic, measured reduction is announced; a choice the visitor made is not news to them.
watch(
  () => props.tier,
  (next, previous) => {
    if (props.reason === 'reduced-motion' || props.override !== 'auto' || next >= previous) return;
    const now = performance.now();
    if (now - lastAnnouncedAt < ANNOUNCE_GAP_MS) return;
    lastAnnouncedAt = now;
    status.value = copy.value.reduced;
    window.clearTimeout(clearTimer);
    clearTimer = window.setTimeout(() => {
      status.value = '';
    }, ANNOUNCE_GAP_MS);
  },
);

// The chip's Aurora parts load with the chip: their entry points define the elements when evaluated.
onMounted(() => {
  void Promise.all([
    import('@re-code/aurora/overlays/au-popover'),
    import('@re-code/aurora/forms/au-radio-group'),
    import('@re-code/aurora/forms/au-radio'),
  ]);
});
onBeforeUnmount(() => window.clearTimeout(clearTimer));
</script>

<template>
  <div class="quality-chip" data-quality-chip-root>
    <au-button variant="ghost" size="small" :popovertarget="popoverId" aria-haspopup="menu" data-quality-chip>
      {{ label }}
    </au-button>
    <au-popover :id="popoverId" placement="bottom-end">
      <div class="quality-chip__menu">
        <p class="quality-chip__title">{{ copy.menuTitle }}</p>
        <au-radio-group v-au-model.change="[choice, (next: unknown) => (choice = next as QualityOverride)]" :aria-label="copy.menuTitle">
          <au-radio value="auto" :label="copy.auto" :checked="choice === 'auto'" />
          <au-radio value="high" :label="copy.high" :checked="choice === 'high'" />
          <au-radio value="medium" :label="copy.medium" :checked="choice === 'medium'" />
          <au-radio value="low" :label="copy.low" :checked="choice === 'low'" />
          <au-radio value="static" :label="copy.static" :checked="choice === 'static'" />
        </au-radio-group>
        <p class="quality-chip__explain">{{ copy.explain }}</p>
      </div>
    </au-popover>
    <p class="quality-chip__status" role="status">{{ status }}</p>
  </div>
</template>

<style scoped lang="scss">
.quality-chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: var(--rx-space-2);
  --aurora-button-ghost-color: rgba(var(--rx-theme-on-background), var(--rx-text-floor-opacity));

  &__menu { display: grid; gap: var(--rx-space-2); min-width: 14rem; padding: var(--rx-space-3); }
  &__title { margin: 0; font: var(--rx-font-weight-medium) var(--rx-font-size-caption)/var(--rx-line-height-normal) var(--rx-font-mono), monospace; }
  &__explain { margin: 0; color: rgba(var(--rx-theme-on-background), var(--rx-text-floor-opacity)); font-size: var(--rx-font-size-caption); }
  &__status { position: absolute; inline-size: 1px; block-size: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
}
</style>
