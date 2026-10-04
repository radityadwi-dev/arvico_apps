<template>
  <div class="search-bar row q-col-gutter-md items-center">
    <div class="col-12 col-md-6">
      <q-input
        v-model="search"
        outlined
        dense
        placeholder="Cari kode barang, nama, spec, atau customer..."
        bg-color="white"
        ><template #prepend><q-icon name="search" color="grey-6" /></template
      ></q-input>
    </div>
    <div class="col-12 col-md-3">
      <q-select
        v-model="category"
        outlined
        dense
        bg-color="white"
        :options="categories"
        label="Status stok"
        clearable
      />
    </div>
    <div class="col-auto"><q-btn outline color="grey-8" icon="tune" label="Filter" no-caps /></div>
  </div>
</template>
<script setup lang="ts">
import { computed } from 'vue';
const props = defineProps<{
  modelValue: string;
  categoryValue: string | null;
  categories: string[];
}>();
const emit = defineEmits<{
  'update:modelValue': [value: string];
  'update:categoryValue': [value: string | null];
}>();
const search = computed({ get: () => props.modelValue, set: (v) => emit('update:modelValue', v) });
const category = computed({
  get: () => props.categoryValue,
  set: (v) => emit('update:categoryValue', v),
});
</script>
