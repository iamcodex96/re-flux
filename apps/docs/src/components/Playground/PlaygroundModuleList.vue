<script setup lang="ts">
import { RouterLink } from 'vue-router';

export interface PlaygroundModuleItem {
  name: string;
  title: string;
  subtitle: string;
  icon: string;
}
export interface PlaygroundModuleGroup {
  key: string;
  title: string;
  items: PlaygroundModuleItem[];
}

defineProps<{
  groups: PlaygroundModuleGroup[];
  currentName: string | symbol | null | undefined;
  compact?: boolean;
}>();
</script>

<template>
  <div class="playground-directory__groups" :class="{ 'playground-directory__groups--compact': compact }">
    <section
      v-for="(group, groupIndex) in groups"
      :key="group.key"
      class="playground-module-group"
      :class="`playground-module-group--${group.key}`"
    >
      <div class="playground-module-group__heading">
        <span class="playground-module-group__number">{{ String(groupIndex + 1).padStart(2, '0') }}</span>
        <h3>{{ group.title }}</h3>
        <span class="playground-module-group__count">{{ String(group.items.length).padStart(2, '0') }}</span>
      </div>
      <nav class="playground-module-group__items" :aria-label="group.title">
        <RouterLink
          v-for="item in group.items"
          :key="item.name"
          :to="{ name: item.name }"
          class="playground-module-link"
          :class="{ 'is-active': currentName === item.name }"
          :aria-current="currentName === item.name ? 'page' : undefined"
        >
          <span class="playground-module-link__icon" aria-hidden="true">
            <au-icon :icon="item.icon as never" decorative style="font-size: 18px" />
          </span>
          <span class="playground-module-link__copy">
            <span class="playground-module-link__title">{{ item.title }}</span>
            <span class="playground-module-link__subtitle">{{ item.subtitle }}</span>
          </span>
          <span class="playground-module-link__arrow" aria-hidden="true">↗</span>
        </RouterLink>
      </nav>
    </section>
  </div>
</template>
