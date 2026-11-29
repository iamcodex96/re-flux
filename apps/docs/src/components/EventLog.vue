<script setup lang="ts">
import { computed } from 'vue';
import { useAppStore } from '../stores/app';

const appStore = useAppStore();
const copy = computed(() => appStore.app.view.eventLog);
const props = defineProps<{
  title?: string;
  eyebrow?: string;
  entries: readonly string[];
  emptyMessage: string;
}>();
const titleText = computed(() => props.title ?? copy.value.staticText.eventLog);
const eyebrowText = computed(() => props.eyebrow ?? copy.value.staticText.lifecycle);

const emit = defineEmits<{
  clear: [];
}>();
</script>

<template>
  <div class="event-log-card"><au-card variant="outlined" padding="none">
    <div class="rx-card__title d-flex align-center justify-space-between pa-4 ga-3">
      <div>
        <div class="text-overline text-primary">{{ eyebrowText }}</div>
        <h2 class="text-h6 font-weight-medium ma-0">{{ titleText }}</h2>
      </div>
      <au-button variant="ghost" size="small" v-bind="entries.length === 0 ? { disabled: true } : {}" @click="emit('clear')"><au-icon icon="trash" decorative /> 
        {{ copy.staticText.clear }}
      </au-button>
    </div>
    <hr class="rx-divider" />
    <ul class="rx-list event-log bg-transparent py-1" v-if="entries.length" role="log" aria-live="polite" aria-relevant="additions text" :aria-label="copy.staticText.updatesAriaLabel.replace('{title}', titleText)">
      <li class="rx-list__item" v-for="(entry, index) in entries" :key="`${entry}-${index}`">
        <span class="rx-list__title text-caption font-monospace">{{ entry }}</span>
      </li>
    </ul>
    <div class="ma-3" v-else><au-alert variant="info">
      {{ emptyMessage }}
    </au-alert></div>
  </au-card></div>
</template>
