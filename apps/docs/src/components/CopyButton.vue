<script setup lang="ts">
import { computed } from 'vue';
import { useAppStore } from '../stores/app';
import { useCopyFeedback } from '../utils/useCopyFeedback';

const props = defineProps<{ text: string }>();

const store = useAppStore();
const copy = computed(() => store.app.view.codeBlock);
const { copied, failed, copy: copyText } = useCopyFeedback();
</script>

<template>
  <span class="copy-button">
    <au-button variant="ghost" size="small" @click="copyText(props.text)">
      <au-icon :icon="copied ? 'check' : 'copy'" decorative /> {{ copied ? copy.copied : copy.copy }}
    </au-button>
    <span class="visually-hidden" role="status" aria-live="polite">{{ copied ? copy.copied : failed ? copy.copyFailed : '' }}</span>
  </span>
</template>
