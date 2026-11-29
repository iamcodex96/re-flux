<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, ref } from 'vue';
import { useAppStore } from '../stores/app';

/**
 * The header toggle for the Telemetry Dock (DESIGN-006). The dock, its popover and its parts load on the first
 * interaction, so none of it is in the entry bundle.
 */
const TelemetryDock = defineAsyncComponent(() => import('./TelemetryDock.vue'));

const store = useAppStore();
const copy = computed(() => store.app.view.telemetryDock);
const armed = ref(false);
const open = ref(false);
const toggle = ref<HTMLElement | null>(null);
const popover = ref<{ show: () => Promise<void>; hide: () => Promise<void> } | null>(null);
let partsLoaded: Promise<unknown> | null = null;

function loadParts(): Promise<unknown> {
  armed.value = true;
  partsLoaded ??= Promise.all([import('@re-code/aurora/overlays/au-popover'), import('./TelemetryDock.vue')]);
  return partsLoaded;
}

async function toggleDock(): Promise<void> {
  if (open.value) {
    await popover.value?.hide();
    return;
  }
  await loadParts();
  await nextTick();
  await customElements.whenDefined('au-popover');
  await popover.value?.show();
}

function onOpen(): void {
  open.value = true;
}

function onClose(): void {
  open.value = false;
  // Closing returns focus to the toggle, whatever closed the dock (Esc, outside click or the toggle).
  void nextTick(() => {
    const button = toggle.value?.querySelector('au-button') as (HTMLElement & { setFocus?: () => Promise<void> }) | null;
    void button?.setFocus?.();
  });
}
</script>

<template>
  <span ref="toggle" class="telemetry-dock-toggle">
    <au-button
      variant="ghost"
      size="small"
      aria-haspopup="dialog"
      :aria-expanded="String(open)"
      data-telemetry-toggle
      @pointerenter="loadParts"
      @focus="loadParts"
      @click="toggleDock"
    >
      {{ copy.toggle }}
    </au-button>
    <au-popover v-if="armed" ref="popover" placement="bottom-end" @au-open="onOpen" @au-close="onClose">
      <TelemetryDock :active="open" />
    </au-popover>
  </span>
</template>
