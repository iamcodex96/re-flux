<script setup lang="ts">
// Type test for the Aurora glue (DESIGN-A03): vue-tsc must accept every line here.
// `scripts/check-aurora-types.mjs --self-test` swaps in a wrong `variant` and expects vue-tsc to fail.
import { ref } from 'vue';
import { vAuModel } from '../src/aurora/vAuModel';

const query = ref('');
const enabled = ref(false);
</script>

<template>
  <au-button variant="primary" size="medium">Save</au-button>
  <au-input v-au-model="[query, (next) => (query = String(next))]" />
  <au-switch v-au-model:checked="[enabled, (next) => (enabled = Boolean(next))]" />
</template>
