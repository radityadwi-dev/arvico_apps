<template>
  <q-page class="page-wrap narrow-page">
    <div class="page-heading">
      <div>
        <div class="eyebrow">SPARE PART INVENTORY</div>
        <h1>Spare Part Transactions</h1>
        <p>Record stock receipts, usage, and controlled adjustments.</p>
      </div>
      <q-btn
        outline
        color="primary"
        icon="history"
        label="Movement history"
        no-caps
        :to="historyTarget"
      />
    </div>
    <q-card v-if="contextActive" flat bordered class="panel q-mb-lg">
      <q-card-section>
        <div class="muted">Spare part context</div>
        <template v-if="contextPart">
          <strong>{{ contextPart.name }}</strong>
          <div v-if="contextPart.specification" class="muted">
            {{ contextPart.specification }}
          </div>
          <div class="q-mt-sm">
            Current stock:
            <strong>{{ formatNumber(contextPart.currentStock) }} {{ contextPart.unit }}</strong>
          </div>
        </template>
        <q-banner v-else rounded class="bg-orange-1 text-orange-10 q-mt-sm">
          The requested spare part is unavailable. Return to movement history and choose a valid
          spare part.
        </q-banner>
      </q-card-section>
    </q-card>
    <q-card flat bordered class="panel form-card">
      <q-tabs
        v-model="tab"
        dense
        align="left"
        active-color="primary"
        indicator-color="primary"
        class="q-px-md"
        ><q-tab name="in" label="Stock IN" icon="south_west" no-caps /><q-tab
          name="out"
          label="Stock OUT / Usage"
          icon="north_east"
          no-caps /><q-tab name="adjustment" label="Adjustment" icon="tune" no-caps
      /></q-tabs>
      <q-separator />
      <q-tab-panels v-model="tab" animated>
        <q-tab-panel name="in"
          ><q-form @submit.prevent="submitIn" class="q-gutter-y-md"
            ><SparePartSelector
              v-model="form.sparePartId"
              :parts="store.parts"
              :disabled="contextActive || saving" /><q-input
              v-model.number="form.quantity"
              outlined
              type="number"
              min="0.001"
              step="0.001"
              label="Quantity *"
              :rules="[positiveRule]" /><q-input
              v-model="form.transactionDate"
              outlined
              type="date"
              label="Transaction date *"
              :rules="[requiredRule]" /><q-input
              v-model="form.notes"
              outlined
              type="textarea"
              autogrow
              label="Notes" />
            <div class="form-actions">
              <q-btn
                unelevated
                color="primary"
                label="Record stock IN"
                no-caps
                type="submit"
                :loading="saving"
              /></div></q-form
        ></q-tab-panel>
        <q-tab-panel name="out"
          ><q-form @submit.prevent="submitOut" class="q-gutter-y-md"
            ><SparePartSelector
              v-model="form.sparePartId"
              :parts="store.parts"
              :disabled="contextActive || saving" />
            <div v-if="selectedPart" class="transaction-stock">
              Current stock
              <strong>{{ formatNumber(selectedPart.currentStock) }} {{ selectedPart.unit }}</strong>
            </div>
            <q-input
              v-model.number="form.quantity"
              outlined
              type="number"
              min="0.001"
              step="0.001"
              label="Quantity used *"
              :rules="[positiveRule, enoughStockRule]" /><q-input
              v-model="form.transactionDate"
              outlined
              type="date"
              label="Transaction date *"
              :rules="[requiredRule]" /><q-input
              v-model="form.notes"
              outlined
              type="textarea"
              autogrow
              label="Notes" />
            <div class="form-actions">
              <q-btn
                unelevated
                color="primary"
                label="Record stock OUT"
                no-caps
                type="submit"
                :loading="saving"
              /></div></q-form
        ></q-tab-panel>
        <q-tab-panel name="adjustment"
          ><q-form @submit.prevent="openAdjustmentConfirmation" class="q-gutter-y-md"
            ><SparePartSelector
              v-model="form.sparePartId"
              :parts="store.parts"
              :disabled="contextActive || saving" />
            <div v-if="selectedPart" class="transaction-stock">
              Current stock
              <strong>{{ formatNumber(selectedPart.currentStock) }} {{ selectedPart.unit }}</strong>
            </div>
            <q-option-group
              v-model="adjustmentDirection"
              :options="directionOptions"
              inline
              color="primary"
              label="Adjustment direction *" /><q-input
              v-model.number="form.quantity"
              outlined
              type="number"
              min="0.001"
              step="0.001"
              label="Quantity *"
              :rules="[positiveRule, enoughAdjustmentStockRule]" /><q-input
              v-model="form.transactionDate"
              outlined
              type="date"
              label="Transaction date *"
              :rules="[requiredRule]" /><q-input
              v-model="form.notes"
              outlined
              type="textarea"
              autogrow
              label="Reason *"
              :rules="[requiredRule]" /><q-banner rounded class="bg-orange-1 text-orange-10"
              >Adjustments are recorded as read-only history entries. Provide a clear
              reason.</q-banner
            >
            <div class="form-actions">
              <q-btn
                unelevated
                color="primary"
                label="Review adjustment"
                no-caps
                type="submit"
                :loading="saving"
              /></div></q-form
        ></q-tab-panel>
      </q-tab-panels>
    </q-card>

    <q-dialog v-model="confirmOpen" persistent
      ><q-card style="max-width: 520px"
        ><q-card-section
          ><div class="text-h6">Confirm adjustment</div>
          <p class="q-mb-none">
            {{ adjustmentDirection === 'INCREASE' ? 'Increase' : 'Decrease' }}
            {{ formatNumber(form.quantity) }} {{ selectedPart?.unit }} for
            <strong>{{ selectedPart?.name }}</strong
            >?
          </p>
          <p class="muted">Reason: {{ form.notes }}</p></q-card-section
        ><q-card-actions align="right"
          ><q-btn flat label="Cancel" no-caps @click="confirmOpen = false" /><q-btn
            unelevated
            color="primary"
            label="Confirm adjustment"
            no-caps
            :loading="saving"
            @click="submitAdjustment" /></q-card-actions></q-card
    ></q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { Notify } from 'quasar';
import { useRoute, useRouter } from 'vue-router';
import { useSparePartStore } from '@/stores/spareParts';
import SparePartSelector from '@/components/SparePartSelector.vue';

const store = useSparePartStore();
const route = useRoute();
const router = useRouter();
const tab = ref('in');
const saving = ref(false);
const confirmOpen = ref(false);
const adjustmentDirection = ref<'INCREASE' | 'DECREASE'>('INCREASE');
const form = reactive({
  sparePartId: null as number | null,
  quantity: 0,
  transactionDate: new Date().toISOString().slice(0, 10),
  notes: '',
});
const querySparePartId = computed(() => {
  const value = route.query.sparePartId;
  const id = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(id) && id > 0 ? id : null;
});
const contextActive = computed(() => querySparePartId.value !== null);
const contextPart = computed(() =>
  querySparePartId.value === null ? undefined : store.partById(querySparePartId.value),
);
const directionOptions = [
  { label: 'Increase', value: 'INCREASE' },
  { label: 'Decrease', value: 'DECREASE' },
];
const selectedPart = computed(() =>
  form.sparePartId ? store.partById(form.sparePartId) : undefined,
);
const historyTarget = computed(() =>
  querySparePartId.value === null
    ? { name: 'spare-part-movements' }
    : { name: 'spare-part-movements', query: { sparePartId: querySparePartId.value } },
);
const formatNumber = (value: number) => value.toLocaleString('id-ID', { maximumFractionDigits: 3 });
const requiredRule = (value: unknown) =>
  (typeof value === 'string' ? Boolean(value.trim()) : Boolean(value)) || 'Required';
const positiveRule = (value: number) =>
  (Number.isFinite(value) && value > 0) || 'Must be greater than zero';
const enoughStockRule = (value: number) =>
  !selectedPart.value ||
  value <= selectedPart.value.currentStock ||
  'Quantity exceeds current stock';
const enoughAdjustmentStockRule = (value: number) =>
  adjustmentDirection.value === 'INCREASE' ||
  !selectedPart.value ||
  value <= selectedPart.value.currentStock ||
  'Adjustment would make stock negative';
async function submitIn() {
  await submit(() => store.recordIn({ ...form, sparePartId: form.sparePartId ?? 0 }));
}
async function submitOut() {
  await submit(() => store.recordOut({ ...form, sparePartId: form.sparePartId ?? 0 }));
}
function openAdjustmentConfirmation() {
  if (!form.sparePartId || !form.quantity || !form.transactionDate || !form.notes.trim()) return;
  confirmOpen.value = true;
}
async function submitAdjustment() {
  confirmOpen.value = false;
  await submit(() =>
    store.recordAdjustment({
      ...form,
      sparePartId: form.sparePartId ?? 0,
      direction: adjustmentDirection.value,
    }),
  );
}
async function submit(action: () => Promise<unknown>) {
  if (contextActive.value && !contextPart.value) return;
  saving.value = true;
  try {
    await action();
    Notify.create({ type: 'positive', message: 'Spare part movement recorded.' });
    form.quantity = 0;
    form.notes = '';
    await router.push(historyTarget.value);
  } catch (error) {
    Notify.create({
      type: 'negative',
      message: error instanceof Error ? error.message : 'Movement could not be recorded.',
    });
  } finally {
    saving.value = false;
  }
}
watch(
  querySparePartId,
  (value) => {
    form.sparePartId = value;
  },
  { immediate: true },
);
onMounted(async () => {
  try {
    await store.loadParts();
  } catch (error) {
    Notify.create({
      type: 'negative',
      message: error instanceof Error ? error.message : 'Failed to load spare parts.',
    });
  }
});
</script>
