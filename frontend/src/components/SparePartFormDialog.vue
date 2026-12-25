<template>
  <q-dialog v-model="open" persistent>
    <q-card style="width: 620px; max-width: 95vw">
      <q-card-section>
        <div class="text-h6">{{ part ? 'Edit spare part' : 'Add spare part' }}</div>
        <div class="muted">Maintain the spare part master without a part code.</div>
      </q-card-section>
      <q-form @submit.prevent="submit">
        <q-card-section class="q-gutter-y-md">
          <q-input
            v-model="form.name"
            outlined
            label="Name *"
            :rules="[requiredRule]"
            :disable="saving"
          />
          <q-input v-model="form.specification" outlined label="Specification" :disable="saving" />
          <div class="row q-col-gutter-md">
            <q-input
              v-model="form.unit"
              class="col-12 col-md-6"
              outlined
              label="Unit *"
              :rules="[requiredRule]"
              :disable="saving"
            />
            <q-input
              v-model.number="form.minStock"
              class="col-12 col-md-6"
              outlined
              type="number"
              min="0"
              label="Minimum stock"
              :rules="[nonNegativeRule]"
              :disable="saving"
            />
          </div>
        </q-card-section>
        <q-card-actions align="right" class="q-pa-md">
          <q-btn flat label="Cancel" no-caps :disable="saving" @click="open = false" />
          <q-btn
            unelevated
            color="primary"
            :label="part ? 'Save changes' : 'Add spare part'"
            type="submit"
            no-caps
            :loading="saving"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, reactive, watch } from 'vue';
import type { SparePart } from '@/types/spare-part';
import type { SparePartInput } from '@/services/spare-part';

const props = defineProps<{ modelValue: boolean; part?: SparePart | null; saving?: boolean }>();
const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  submit: [value: SparePartInput];
}>();
const open = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
});
const form = reactive<SparePartInput>({ name: '', specification: '', unit: '', minStock: 0 });

watch(
  () => [props.modelValue, props.part] as const,
  ([isOpen, part]) => {
    if (!isOpen) return;
    form.name = part?.name ?? '';
    form.specification = part?.specification ?? '';
    form.unit = part?.unit ?? '';
    form.minStock = part?.minStock ?? 0;
  },
  { immediate: true },
);

const requiredRule = (value: string) => Boolean(value?.trim()) || 'Required';
const nonNegativeRule = (value: number) =>
  (Number.isFinite(value) && value >= 0) || 'Must be zero or greater';
function submit() {
  emit('submit', {
    ...form,
    name: form.name.trim(),
    specification: form.specification.trim(),
    unit: form.unit.trim(),
  });
}
</script>
