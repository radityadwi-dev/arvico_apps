<template>
  <q-page class="page-wrap">
    <div class="page-heading">
      <div>
        <div class="eyebrow">SPARE PART INVENTORY</div>
        <h1>Spare Part</h1>
        <p>Manage spare part master data and monitor current stock.</p>
      </div>
      <q-btn
        unelevated
        color="primary"
        icon="add"
        label="Add spare part"
        no-caps
        @click="openCreate"
      />
    </div>

    <div class="summary-grid q-mb-lg">
      <q-card flat bordered class="summary-card"
        ><q-card-section
          ><div class="summary-label">Spare part types</div>
          <div class="summary-value">{{ store.parts.length }}</div>
          <div class="summary-foot">Master records</div></q-card-section
        ></q-card
      >
      <q-card flat bordered class="summary-card"
        ><q-card-section
          ><div class="summary-label">Total current stock</div>
          <div class="summary-value">{{ formatNumber(store.totalStock) }}</div>
          <div class="summary-foot">Across all spare parts</div></q-card-section
        ></q-card
      >
      <q-card flat bordered class="summary-card"
        ><q-card-section
          ><div class="summary-label">Needs attention</div>
          <div class="summary-value stock-low">{{ attentionCount }}</div>
          <div class="summary-foot">Low or out of stock</div></q-card-section
        ></q-card
      >
    </div>

    <q-card flat bordered class="panel">
      <q-card-section class="row items-center q-col-gutter-md">
        <q-input
          v-model="search"
          class="col-12 col-md-6"
          outlined
          dense
          clearable
          debounce="300"
          placeholder="Search name or specification"
          prefix=""
        />
        <q-space />
        <q-btn
          flat
          color="primary"
          icon="refresh"
          label="Refresh"
          no-caps
          :loading="store.loading"
          @click="load"
        />
      </q-card-section>
      <q-table
        flat
        class="data-table"
        :rows="filteredRows"
        :columns="columns"
        row-key="id"
        :loading="store.loading"
        :pagination="{ rowsPerPage: 8 }"
        no-data-label="No spare parts found"
      >
        <template #body-cell-name="props"
          ><q-td :props="props"
            ><strong>{{ props.row.name }}</strong></q-td
          ></template
        >
        <template #body-cell-specification="props"
          ><q-td :props="props">{{ props.row.specification || '—' }}</q-td></template
        >
        <template #body-cell-currentStock="props"
          ><q-td :props="props"
            ><span
              :class="props.row.currentStock <= props.row.minStock ? 'stock-low' : 'stock-good'"
              >{{ formatNumber(props.row.currentStock) }} {{ props.row.unit }}</span
            ></q-td
          ></template
        >
        <template #body-cell-status="props"
          ><q-td :props="props"
            ><SparePartStatusBadge
              :stock="props.row.currentStock"
              :min-stock="props.row.minStock" /></q-td
        ></template>
        <template #body-cell-actions="props"
          ><q-td :props="props"
            ><q-btn
              flat
              round
              dense
              icon="more_horiz"
              color="grey-7"
              aria-label="Spare part actions"
              @click.stop
              ><q-menu
                ><q-list style="min-width: 170px"
                  ><q-item v-close-popup clickable @click="viewDetail(props.row.id)"
                    ><q-item-section avatar
                      ><q-icon name="visibility" color="primary" /></q-item-section
                    ><q-item-section>View detail</q-item-section></q-item
                  ><q-item v-close-popup clickable @click="openEdit(props.row)"
                    ><q-item-section avatar><q-icon name="edit" color="primary" /></q-item-section
                    ><q-item-section>Edit spare part</q-item-section></q-item
                  ></q-list
                ></q-menu
              ></q-btn
            ></q-td
          ></template
        >
      </q-table>
    </q-card>

    <SparePartFormDialog v-model="dialogOpen" :part="editing" :saving="saving" @submit="save" />
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { Notify } from 'quasar';
import { useRouter } from 'vue-router';
import SparePartFormDialog from '@/components/SparePartFormDialog.vue';
import SparePartStatusBadge from '@/components/SparePartStatusBadge.vue';
import { useSparePartStore } from '@/stores/spareParts';
import type { SparePart } from '@/types/spare-part';
import type { SparePartInput } from '@/services/spare-part';

const store = useSparePartStore();
const router = useRouter();
const search = ref('');
const dialogOpen = ref(false);
const editing = ref<SparePart | null>(null);
const saving = ref(false);
const columns = [
  { name: 'name', label: 'Name', field: 'name', align: 'left' as const, sortable: true },
  { name: 'specification', label: 'Specification', field: 'specification', align: 'left' as const },
  { name: 'unit', label: 'Unit', field: 'unit', align: 'left' as const },
  {
    name: 'currentStock',
    label: 'Current stock',
    field: 'currentStock',
    align: 'right' as const,
    sortable: true,
  },
  {
    name: 'minStock',
    label: 'Minimum stock',
    field: 'minStock',
    align: 'right' as const,
    sortable: true,
  },
  { name: 'status', label: 'Status', field: 'currentStock', align: 'left' as const },
  { name: 'actions', label: '', field: 'id', align: 'right' as const },
];
const filteredRows = computed(() => {
  const query = search.value.trim().toLowerCase();
  if (!query) return store.parts;
  return store.parts.filter((part) =>
    `${part.name} ${part.specification}`.toLowerCase().includes(query),
  );
});
const attentionCount = computed(
  () => store.parts.filter((part) => part.currentStock <= part.minStock).length,
);
const formatNumber = (value: number) => value.toLocaleString('id-ID', { maximumFractionDigits: 3 });
async function load() {
  try {
    await store.loadParts();
  } catch (error) {
    Notify.create({
      type: 'negative',
      message: error instanceof Error ? error.message : 'Failed to load spare parts.',
    });
  }
}
function openCreate() {
  editing.value = null;
  dialogOpen.value = true;
}
function openEdit(part: SparePart) {
  editing.value = part;
  dialogOpen.value = true;
}
function viewDetail(id: number) {
  void router.push({ name: 'spare-part-detail', params: { id } });
}
async function save(input: SparePartInput) {
  saving.value = true;
  try {
    if (editing.value) await store.updatePart(editing.value.id, input);
    else await store.createPart(input);
    dialogOpen.value = false;
    Notify.create({
      type: 'positive',
      message: editing.value ? 'Spare part updated.' : 'Spare part created.',
    });
  } catch (error) {
    Notify.create({
      type: 'negative',
      message: error instanceof Error ? error.message : 'Spare part could not be saved.',
    });
  } finally {
    saving.value = false;
  }
}
watch(search, () => undefined);
onMounted(load);
</script>
