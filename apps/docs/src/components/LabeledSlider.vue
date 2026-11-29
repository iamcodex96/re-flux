<script setup lang="ts">
import { useId } from 'vue';

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{
  modelValue: number;
  label: string;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  valueText?: string;
}>(), {
  step: 1,
  disabled: false,
});

const emit = defineEmits<{
  'update:modelValue': [value: number];
}>();

const uid = useId();
const labelId = `slider-label-${uid}`;
const inputId = `slider-input-${uid}`;

function updateValue(value: number | number[]): void {
  const normalized = Array.isArray(value) ? value[0] : value;
  if (typeof normalized === 'number' && Number.isFinite(normalized)) {
    emit('update:modelValue', normalized);
  }
}
</script>

<template>
  <div class="labeled-slider" v-bind="$attrs">
    <div class="labeled-slider__heading">
      <label :id="labelId" :for="inputId" class="labeled-slider__label">{{ props.label }}</label>
      <au-badge v-if="props.valueText !== undefined" variant="soft" color="primary" size="small" pill>
        {{ props.valueText }}
      </au-badge>
    </div>
    <div class="rx-range">
      <input
        :id="inputId"
        class="rx-range__input"
        type="range"
        :value="props.modelValue"
        :min="props.min"
        :max="props.max"
        :step="props.step"
        :disabled="props.disabled"
        :aria-labelledby="labelId"
        @input="updateValue(Number(($event.target as HTMLInputElement).value))"
      />
    </div>
  </div>
</template>
