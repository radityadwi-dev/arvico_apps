<template>
  <q-page class="page-wrap">
    <div class="page-heading">
      <div>
        <div class="eyebrow">SPARE PART INVENTORY</div>
        <h1>Movement History</h1>
        <p>Read-only history of every spare part movement.</p>
      </div>
      <q-btn
        unelevated
        color="primary"
        icon="add"
        :label="contextActive ? '+ New Spare Part Transaction' : 'Record movement'"
        no-caps
        :to="transactionTarget"
        :disable="contextActive && !contextPart"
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
          The requested spare part is unavailable. No movements can be shown for this context.
        </q-banner>
      </q-card-section>
    </q-card>
    <q-card flat bordered class="panel">
      <q-card-section class="row q-col-gutter-md items-center">
        <q-input
          v-model="search"
          class="col-12 col-md-3"
          outlined
          dense
          clearable
          debounce="300"
          label="Search"
        />
        <q-select
          v-model="sparePartId"
          class="col-12 col-md-3"
          outlined
          dense
          emit-value
          map-options
          label="Spare part"
          :options="partOptions"
          :disable="contextActive"
          :clearable="!contextActive"
        />
        <q-select
          v-model="movementType"
          class="col-12 col-md-2"
          outlined
          dense
          clearable
          emit-value
          map-options
          label="Type"
          :options="typeOptions"
        />
        <q-input v-model="from" class="col-6 col-md-2" outlined dense type="date" label="From" />
        <q-input v-model="to" class="col-6 col-md-2" outlined dense type="date" label="To" />
      </q-card-section>
      <q-table
        flat
        class="data-table"
        :rows="filteredRows"
        :columns="columns"
        row-key="id"
        :loading="store.movementLoading"
        :pagination="pagination"
        :rows-per-page-options="[10, 25, 50]"
        :rows-number="store.totalMovements"
        @request="handleRequest"
        no-data-label="No movements found"
      >
        <template #body-cell-transactionDate="props"
          ><q-td :props="props">{{ formatDate(props.row.transactionDate) }}</q-td></template
        >
        <template #body-cell-name="props"
          ><q-td :props="props"
            ><strong>{{ props.row.sparePartName }}</strong>
            <div class="small muted">{{ props.row.specification || '—' }}</div></q-td
          ></template
        >
        <template #body-cell-movementType="props"
          ><q-td :props="props"
            ><q-badge
              :color="movementColor(props.row.movementType)"
              :label="movementLabel(props.row)"
              rounded /></q-td
        ></template>
        <template #body-cell-quantity="props"
          ><q-td :props="props" class="text-right"
            >{{ formatNumber(props.row.quantity) }} {{ props.row.unit }}</q-td
          ></template
        >
        <template #body-cell-notes="props"
          ><q-td :props="props">{{ props.row.notes || '—' }}</q-td></template
        >
        <template #body-cell-createdBy="props"
          ><q-td :props="props">{{
            props.row.createdByEmail || `Owner #${props.row.createdBy}`
          }}</q-td></template
        >
      </q-table>
    </q-card>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { Notify } from 'quasar';
import { useRoute } from 'vue-router';
import { useSparePartStore } from '@/stores/spareParts';
import type { SparePartMovement } from '@/types/spare-part';
const store = useSparePartStore();
const route = useRoute();
const search = ref('');
const contextualSparePartId = computed(() => {
  const value = route.query.sparePartId;
  const id = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(id) && id > 0 ? id : null;
});
const sparePartId = ref<number | null>(contextualSparePartId.value);
const movementType = ref<string | null>(null);
const from = ref('');
const to = ref('');
const pagination = ref({ page: 1, rowsPerPage: 10, rowsNumber: 0 });
const typeOptions = [
  { label: 'IN', value: 'IN' },
  { label: 'OUT', value: 'OUT' },
  { label: 'ADJUSTMENT', value: 'ADJUSTMENT' },
];
const partOptions = computed(() =>
  store.parts.map((part) => ({
    label: `${part.name}${part.specification ? ` — ${part.specification}` : ''}`,
    value: part.id,
  })),
);
const contextActive = computed(() => contextualSparePartId.value !== null);
const contextPart = computed(() =>
  contextualSparePartId.value === null
    ? undefined
    : store.partById(contextualSparePartId.value),
);
const transactionTarget = computed(() =>
  contextualSparePartId.value === null
    ? { name: 'spare-part-transactions' }
    : {
        name: 'spare-part-transactions',
        query: { sparePartId: contextualSparePartId.value },
      },
);
const columns = [
  {
    name: 'transactionDate',
    label: 'Transaction date',
    field: 'transactionDate',
    align: 'left' as const,
  },
  { name: 'name', label: 'Spare part', field: 'sparePartId', align: 'left' as const },
  { name: 'movementType', label: 'Movement type', field: 'movementType', align: 'left' as const },
  { name: 'quantity', label: 'Quantity', field: 'quantity', align: 'right' as const },
  { name: 'notes', label: 'Notes', field: 'notes', align: 'left' as const },
  { name: 'createdBy', label: 'Created by', field: 'createdBy', align: 'left' as const },
];
const filteredRows = computed(() => store.movements);
function formatNumber(value: number) {
  return value.toLocaleString('id-ID', { maximumFractionDigits: 3 });
}
function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(value));
}
function movementLabel(movement: SparePartMovement) {
  return movement.movementType === 'ADJUSTMENT'
    ? `ADJUSTMENT · ${movement.adjustmentDirection}`
    : movement.movementType;
}
function movementColor(type: string) {
  return type === 'IN' ? 'positive' : type === 'OUT' ? 'primary' : 'warning';
}
async function load() {
  try {
    await store.loadMovements({
      sparePartId: sparePartId.value ?? undefined,
      from: from.value || undefined,
      to: to.value || undefined,
      search: search.value.trim() || undefined,
      movementType: movementType.value || undefined,
      page: pagination.value.page,
      limit: pagination.value.rowsPerPage,
    });
    pagination.value.rowsNumber = store.totalMovements;
  } catch (error) {
    Notify.create({
      type: 'negative',
      message: error instanceof Error ? error.message : 'Failed to load movement history.',
    });
  }
}
function handleRequest(request: { pagination: { page: number; rowsPerPage: number } }) {
  pagination.value = {
    ...pagination.value,
    page: request.pagination.page,
    rowsPerPage: request.pagination.rowsPerPage,
  };
  void load();
}
watch([sparePartId, from, to, search, movementType], () => {
  pagination.value.page = 1;
  void load();
});
watch(contextualSparePartId, (value) => {
  sparePartId.value = value;
});
onMounted(async () => {
  try {
    await store.loadParts();
    sparePartId.value = contextualSparePartId.value;
    await load();
  } catch (error) {
    Notify.create({
      type: 'negative',
      message: error instanceof Error ? error.message : 'Failed to load movement history.',
    });
  }
});
</script>
