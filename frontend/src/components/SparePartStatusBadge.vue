<template>
  <q-badge :color="color" :label="label" rounded />
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{ stock: number; minStock: number }>();
const status = computed(() =>
  props.stock === 0 ? 'out' : props.stock <= props.minStock ? 'low' : 'normal',
);
const label = computed(
  () => ({ normal: 'Normal', low: 'Low Stock', out: 'Out of Stock' })[status.value],
);
const color = computed(
  () => ({ normal: 'positive', low: 'warning', out: 'negative' })[status.value],
);
</script>
