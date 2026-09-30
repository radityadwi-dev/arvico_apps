<template>
  <q-card flat bordered class="summary-card"
    ><q-card-section
      ><div class="summary-icon" :class="`tone-${tone}`"><q-icon :name="icon" size="21px" /></div>
      <div class="summary-label">{{ label }}</div>
      <div class="summary-value">{{ value }}</div>
      <div class="summary-foot">
        <span :class="trendClass">{{ trend }}</span> <span>{{ footnote }}</span>
      </div></q-card-section
    ></q-card
  >
</template>
<script setup lang="ts">
defineProps<{
  label: string;
  value: string | number;
  icon: string;
  tone: string;
  trend: string;
  footnote: string;
  trendClass?: string;
}>();
</script>
