<template>
  <q-page class="page-wrap">
    <div class="page-heading report-toolbar">
      <div>
        <div class="eyebrow">SPARE PART INVENTORY</div>
        <h1>Rekap Pemakaian Spare Part</h1>
        <p>Monthly usage from recorded stock OUT movements.</p>
      </div>
      <div class="row q-gutter-sm">
        <q-btn
          outline
          color="primary"
          icon="download"
          label="Export Excel"
          no-caps
          :disable="!rows.length"
          @click="exportExcel"
        /><q-btn
          unelevated
          color="primary"
          icon="print"
          label="Print"
          no-caps
          :disable="!rows.length"
          @click="printReport"
        />
      </div>
    </div>
    <q-card flat bordered class="panel q-mb-lg"
      ><q-card-section class="row q-col-gutter-md items-center"
        ><q-select
          v-model="year"
          class="col-12 col-md-2"
          outlined
          dense
          emit-value
          map-options
          label="Year"
          :options="yearOptions" /><q-select
          v-model="specification"
          class="col-12 col-md-4"
          outlined
          dense
          clearable
          label="Specification"
          :options="specificationOptions" /><q-input
          v-model="search"
          class="col-12 col-md-4"
          outlined
          dense
          clearable
          label="Search spare part" /><q-btn
          flat
          color="primary"
          icon="refresh"
          label="Refresh"
          no-caps
          :loading="store.reportLoading"
          @click="load" /></q-card-section
    ></q-card>
    <div class="summary-grid q-mb-lg">
      <q-card flat bordered class="summary-card"
        ><q-card-section
          ><div class="summary-label">Spare part types</div>
          <div class="summary-value">{{ rows.length }}</div>
          <div class="summary-foot">Following active filters</div></q-card-section
        ></q-card
      ><q-card flat bordered class="summary-card"
        ><q-card-section
          ><div class="summary-label">Total pemakaian</div>
          <div class="summary-value">{{ formatNumber(totalUsage) }}</div>
          <div class="summary-foot">OUT quantity in {{ year }}</div></q-card-section
        ></q-card
      ><q-card flat bordered class="summary-card"
        ><q-card-section
          ><div class="summary-label">Total transaksi pemakaian</div>
          <div class="summary-value">{{ totalOutTransactions }}</div>
          <div class="summary-foot">OUT transactions in {{ year }}</div></q-card-section
        ></q-card
      >
    </div>
    <q-card flat bordered class="panel"
      ><q-card-section class="report-caption"
        ><strong>Rekap Pemakaian Spare Part — {{ year }}</strong
        ><span class="muted">0 ditampilkan sebagai —</span></q-card-section
      ><q-inner-loading :showing="store.reportLoading"
        ><q-spinner color="primary" size="40px"
      /></q-inner-loading>
      <div class="report-scroll">
        <table class="usage-table">
          <thead>
            <tr>
              <th class="sticky-identity">Nama Barang</th>
              <th class="sticky-identity second">Spek Barang</th>
              <th v-for="month in months" :key="month.key">{{ month.label }}</th>
              <th>Total Pemakaian</th>
              <th>Rata-rata/Bulan</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.sparePartId">
              <td class="sticky-identity">
                <strong>{{ row.name }}</strong>
              </td>
              <td class="sticky-identity second">{{ row.specification || '—' }}</td>
              <td v-for="month in months" :key="month.key" class="number-cell">
                {{ displayNumber(row[month.key]) }}
              </td>
              <td class="number-cell total-cell">{{ displayNumber(row.totalUsage) }}</td>
              <td class="number-cell">{{ formatNumber(row.averageUsage) }}</td>
            </tr>
            <tr v-if="!store.reportLoading && !rows.length">
              <td colspan="16" class="empty-state">
                No usage data found for the selected filters.
              </td>
            </tr>
          </tbody>
        </table>
      </div></q-card
    >
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { Notify } from 'quasar';
import { useSparePartStore } from '@/stores/spareParts';
const store = useSparePartStore();
const currentYear = new Date().getFullYear();
const year = ref(currentYear);
const search = ref('');
const specification = ref<string | null>(null);
type MonthKey =
  | 'january'
  | 'february'
  | 'march'
  | 'april'
  | 'may'
  | 'june'
  | 'july'
  | 'august'
  | 'september'
  | 'october'
  | 'november'
  | 'december';
const yearOptions = Array.from({ length: 7 }, (_, index) => currentYear - 3 + index).map(
  (value) => ({ label: String(value), value }),
);
const specificationOptions = computed(() => [
  ...new Set(store.parts.map((part) => part.specification).filter(Boolean)),
]);
const months: Array<{ key: MonthKey; label: string }> = [
  { key: 'january', label: 'Januari' },
  { key: 'february', label: 'Februari' },
  { key: 'march', label: 'Maret' },
  { key: 'april', label: 'April' },
  { key: 'may', label: 'Mei' },
  { key: 'june', label: 'Juni' },
  { key: 'july', label: 'Juli' },
  { key: 'august', label: 'Agustus' },
  { key: 'september', label: 'September' },
  { key: 'october', label: 'Oktober' },
  { key: 'november', label: 'November' },
  { key: 'december', label: 'Desember' },
];
const rows = computed(() => store.report);
const totalUsage = computed(() => rows.value.reduce((sum, row) => sum + row.totalUsage, 0));
const totalOutTransactions = computed(() =>
  rows.value.reduce((sum, row) => sum + row.totalOutTransactions, 0),
);
function formatNumber(value: number) {
  return value.toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}
function displayNumber(value: number) {
  return value === 0 ? '—' : formatNumber(value);
}
async function load() {
  try {
    await store.loadReport({
      year: year.value,
      specification: specification.value ?? undefined,
      search: search.value.trim() || undefined,
    });
  } catch (error) {
    Notify.create({
      type: 'negative',
      message: error instanceof Error ? error.message : 'Failed to load usage report.',
    });
  }
}
function escapeHtml(value: unknown) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
function reportRowsHtml() {
  return rows.value
    .map(
      (row) =>
        `<tr><td>${escapeHtml(row.name)}</td><td>${escapeHtml(row.specification)}</td>${months.map((month) => `<td>${row[month.key]}</td>`).join('')}<td>${row.totalUsage}</td><td>${row.averageUsage}</td></tr>`,
    )
    .join('');
}
function exportExcel() {
  const headers = [
    'Nama Barang',
    'Spek Barang',
    ...months.map((month) => month.label),
    'Total Pemakaian',
    'Rata-rata/Bulan',
  ];
  const html = `<html><head><meta charset="UTF-8"><style>table{border-collapse:collapse}th,td{border:1px solid #999;padding:6px}th{background:#eaf1ff}td{mso-number-format:'0.00'}</style></head><body><h2>Rekap Pemakaian Spare Part</h2><p>Tahun laporan: ${year.value}</p><table><thead><tr>${headers.map((header) => `<th>${escapeHtml(header)}</th>`).join('')}</tr></thead><tbody>${reportRowsHtml()}</tbody></table></body></html>`;
  const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `rekap-pemakaian-spare-part-${year.value}.xls`;
  link.click();
  URL.revokeObjectURL(url);
}
function printReport() {
  const printWindow = window.open('', '_blank', 'noopener,noreferrer');
  if (!printWindow) return;
  printWindow.document.write(
    `<html><head><title>Rekap Pemakaian Spare Part</title><style>@page{size:landscape;margin:10mm}body{font-family:Arial,sans-serif;font-size:9px}h2{font-size:16px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #555;padding:4px;text-align:right}th:nth-child(1),th:nth-child(2),td:nth-child(1),td:nth-child(2){text-align:left}thead{display:table-header-group}</style></head><body><h2>Rekap Pemakaian Spare Part</h2><p>Tahun laporan: ${year.value}</p><table><thead><tr>${['Nama Barang', 'Spek Barang', ...months.map((month) => month.label), 'Total Pemakaian', 'Rata-rata/Bulan'].map((header) => `<th>${escapeHtml(header)}</th>`).join('')}</tr></thead><tbody>${reportRowsHtml()}</tbody></table></body></html>`,
  );
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
}
watch([year, specification, search], () => {
  void load();
});
onMounted(async () => {
  await store.loadParts();
  await load();
});
</script>

<style scoped>
.report-caption {
  display: flex;
  justify-content: space-between;
  gap: 16px;
}
.report-scroll {
  overflow-x: auto;
}
.usage-table {
  border-collapse: collapse;
  min-width: 1450px;
  width: 100%;
}
.usage-table th,
.usage-table td {
  border-bottom: 1px solid var(--line);
  padding: 12px 10px;
  white-space: nowrap;
  font-size: 12px;
}
.usage-table th {
  background: #f8fafc;
  color: #718096;
  font-size: 10px;
  letter-spacing: 0.4px;
  text-transform: uppercase;
  text-align: right;
}
.usage-table th:first-child,
.usage-table th:nth-child(2),
.usage-table td:first-child,
.usage-table td:nth-child(2) {
  text-align: left;
}
.number-cell {
  text-align: right;
}
.total-cell {
  font-weight: 700;
  color: var(--blue);
}
.sticky-identity {
  position: sticky;
  left: 0;
  z-index: 1;
  background: white;
  min-width: 150px;
}
.sticky-identity.second {
  left: 150px;
  min-width: 170px;
}
thead .sticky-identity {
  z-index: 2;
  background: #f8fafc;
}
</style>
