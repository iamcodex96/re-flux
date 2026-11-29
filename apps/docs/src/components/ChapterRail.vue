<script setup lang="ts">
defineProps<{
  label: string;
  progressLabel: string;
  chapters: ReadonlyArray<{ number: string; title: string }>;
  activeIndex: number;
  progress: number;
}>();

const emit = defineEmits<{ select: [index: number] }>();
</script>

<template>
  <nav class="chapter-rail" :aria-label="label">
    <ol class="chapter-rail__list">
      <li v-for="(chapter, index) in chapters" :key="chapter.number">
        <au-button
          variant="ghost"
          size="small"
          :aria-current="activeIndex === index ? 'step' : undefined"
          @click="emit('select', index)"
        >
          <span class="chapter-rail__number">{{ chapter.number }}</span> {{ chapter.title }}
        </au-button>
      </li>
    </ol>
    <progress class="rx-progress chapter-rail__progress" :value="Math.round(progress * 100)" max="100" :aria-label="progressLabel" />
  </nav>
</template>

<style scoped lang="scss">
.chapter-rail {
  display: grid;
  gap: var(--rx-space-2);
  padding: var(--rx-space-3) var(--rx-space-4) var(--rx-space-4);

  &__list {
    display: flex;
    flex-wrap: wrap;
    gap: var(--rx-space-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__number { color: var(--rx-color-secondary); font-family: var(--rx-font-mono), monospace; }
  &__progress { height: 4px; }
}
</style>
