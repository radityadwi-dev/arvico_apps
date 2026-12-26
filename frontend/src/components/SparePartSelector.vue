<template>
  <q-select
    v-model="value"
    outlined
    emit-value
    map-options
    use-input
    clearable
    option-label="label"
    option-value="value"
    label="Spare part *"
    :disable="disabled"
    :options="filteredOptions"
    :rules="[requiredRule]"
    @filter="filterOptions"
  >
    <template #option="scope"
      ><q-item v-bind="scope.itemProps"
        ><q-item-section
          ><q-item-label>{{ scope.opt.label }}</q-item-label
          ><q-item-label caption>{{ scope.opt.stock }}</q-item-label></q-item-section
        ></q-item
      ></template
    >
  </q-select>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { SparePart } from '@/types/spare-part';
const props = defineProps<{
  modelValue: number | null;
  parts: SparePart[];
  disabled?: boolean;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: number | null] }>();
const value = computed({
  get: () => props.modelValue,
  set: (item: number | null) => emit('update:modelValue', item),
});
const options = computed(() =>
  props.parts.map((part) => ({
    value: part.id,
    label: `${part.name}${part.specification ? ` — ${part.specification}` : ''}`,
    stock: `Stock: ${part.currentStock.toLocaleString('id-ID')} ${part.unit}`,
  })),
);
const filteredOptions = ref(options.value);
watch(options, (next) => {
  filteredOptions.value = next;
});
function filterOptions(valueText: string, update: (callback: () => void) => void) {
  update(() => {
    const query = valueText.toLowerCase();
    filteredOptions.value = options.value.filter((option) =>
      option.label.toLowerCase().includes(query),
    );
  });
}
const requiredRule = (valueToValidate: number | null) =>
  Boolean(valueToValidate) || 'Spare part is required';
</script>
