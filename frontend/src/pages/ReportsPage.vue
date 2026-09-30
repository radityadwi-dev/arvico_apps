<template>
  <q-page class="page-wrap">
    <div class="page-heading">
      <div>
        <div class="eyebrow">INSIGHTS</div>
        <h1>Reports</h1>
        <p>Understand your inventory performance at a glance.</p>
      </div>
      <div class="row q-gutter-sm">
        <q-btn
          outline
          color="grey-8"
          icon="print"
          label="Print report"
          no-caps
          :disable="isPrinting"
          @click="openPrintDialog"
        />
        <q-btn
          outline
          color="grey-8"
          icon="download"
          label="Export report"
          no-caps
          :disable="isExporting"
          @click="openExportDialog"
        />
      </div>
    </div>
    <div class="content-grid">
      <q-card flat bordered class="panel">
        <q-card-section>
          <h2>Stock by category</h2>
          <p class="muted">Current units across your catalog</p>
          <div v-for="item in categoryRows" :key="item.name" class="report-row">
            <div class="row items-center">
              <span>{{ item.name || 'Uncategorized' }}</span>
              <q-space />
              <strong>{{ item.total }}</strong>
            </div>
            <q-linear-progress
              :value="item.total / maxStock"
              color="primary"
              track-color="blue-1"
              rounded
              class="q-mt-sm"
            />
          </div>
        </q-card-section>
      </q-card>
      <q-card flat bordered class="panel">
        <q-card-section>
          <h2>Movement summary</h2>
          <p class="muted">All recorded transactions</p>
          <div class="movement-number">{{ store.transactions.length }}</div>
          <div class="muted">total movements</div>
          <div class="detail-line q-mt-xl">
            <span>Stock in</span>
            <strong class="text-positive">{{ incoming }}</strong>
          </div>
          <div class="detail-line">
            <span>Stock out</span>
            <strong class="text-negative">{{ outgoing }}</strong>
          </div>
        </q-card-section>
      </q-card>
    </div>
    <q-dialog v-model="exportDialogOpen" persistent>
      <q-card style="width: 560px; max-width: 95vw">
        <q-card-section>
          <div class="text-h6">Export report</div>
          <div class="muted">Unduh laporan stok barang ke format Excel (.xlsx).</div>
        </q-card-section>
        <q-form @submit.prevent="exportReport">
          <q-card-section class="q-gutter-y-md">
            <q-input
              v-model="reportTitle"
              outlined
              label="Report title *"
              autofocus
              :disable="isExporting"
              :rules="[(value: string) => Boolean(value?.trim()) || 'Title is required']"
            />
            <q-select
              v-model="selectedCustomers"
              outlined
              multiple
              use-input
              use-chips
              hide-selected
              clearable
              emit-value
              map-options
              label="Filter by customer"
              hint="Leave empty to include all customers"
              :options="customerOptions"
              :disable="isExporting || !customerOptions.length"
            />
            <q-select
              v-model="selectedModels"
              outlined
              multiple
              use-input
              use-chips
              hide-selected
              clearable
              emit-value
              map-options
              label="Filter by product code / model"
              hint="Leave empty to include all models"
              :options="modelOptions"
              :disable="isExporting"
            />
          </q-card-section>
          <q-card-actions align="right" class="q-pa-md">
            <q-btn
              flat
              label="Cancel"
              no-caps
              :disable="isExporting"
              @click="exportDialogOpen = false"
            />
            <q-btn
              unelevated
              color="primary"
              icon="table_view"
              label="Export to Excel"
              type="submit"
              no-caps
              :loading="isExporting"
              :disable="isExporting"
            />
          </q-card-actions>
        </q-form>
      </q-card>
    </q-dialog>
    <q-dialog v-model="printDialogOpen" persistent>
      <q-card style="width: 560px; max-width: 95vw">
        <q-card-section>
          <div class="text-h6">Print report</div>
          <div class="muted">Cetak laporan stok barang ke printer atau simpan sebagai PDF.</div>
        </q-card-section>
        <q-form @submit.prevent="printReport">
          <q-card-section class="q-gutter-y-md">
            <q-input
              v-model="printTitle"
              outlined
              label="Report title *"
              autofocus
              :disable="isPrinting"
              :rules="[(value: string) => Boolean(value?.trim()) || 'Title is required']"
            />
            <q-select
              v-model="printSelectedCustomers"
              outlined
              multiple
              use-input
              use-chips
              hide-selected
              clearable
              emit-value
              map-options
              label="Filter by customer"
              hint="Leave empty to include all customers"
              :options="customerOptions"
              :disable="isPrinting || !customerOptions.length"
            />
            <q-select
              v-model="printSelectedModels"
              outlined
              multiple
              use-input
              use-chips
              hide-selected
              clearable
              emit-value
              map-options
              label="Filter by product code / model"
              hint="Leave empty to include all models"
              :options="printModelOptions"
              :disable="isPrinting"
            />
          </q-card-section>
          <q-card-actions align="right" class="q-pa-md">
            <q-btn
              flat
              label="Cancel"
              no-caps
              :disable="isPrinting"
              @click="printDialogOpen = false"
            />
            <q-btn
              unelevated
              color="primary"
              icon="print"
              label="Print"
              type="submit"
              no-caps
              :loading="isPrinting"
              :disable="isPrinting"
            />
          </q-card-actions>
        </q-form>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { Notify } from 'quasar';
import * as XLSX from 'xlsx';
import { useInventoryStore } from '@/stores/inventory';
import { useCustomerStore } from '@/stores/customers';

const store = useInventoryStore();
const customerStore = useCustomerStore();
onMounted(() => {
  void store.load();
  void customerStore.load();
});
const customerName = (product: (typeof store.productRows)[number]) =>
  customerStore.getName(product.customerId);
const isExporting = ref(false);
const exportDialogOpen = ref(false);
const reportTitle = ref('Stock Finish Good Report');
const selectedCustomers = ref<string[]>([]);
const selectedModels = ref<number[]>([]);

// ── Print state (terpisah dari Export Excel) ──────────────────────────────────
const isPrinting = ref(false);
const printDialogOpen = ref(false);
const printTitle = ref('Stock Finish Good Report');
const printSelectedCustomers = ref<string[]>([]);
const printSelectedModels = ref<number[]>([]);

const categoryRows = computed(() =>
  [...new Set<string>(store.productRows.map((product) => product.category))].map((name) => ({
    name,
    total: store.productRows
      .filter((product) => product.category === name)
      .reduce((sum, product) => sum + product.stock, 0),
  })),
);

const maxStock = computed(() => Math.max(...categoryRows.value.map((row) => row.total), 1));
const incoming = computed(() =>
  store.transactions
    .filter((transaction) => transaction.type === 'IN')
    .reduce((sum, transaction) => sum + transaction.quantity, 0),
);
const outgoing = computed(() =>
  store.transactions
    .filter((transaction) => transaction.type === 'OUT')
    .reduce((sum, transaction) => sum + transaction.quantity, 0),
);

const customerOptions = computed(() =>
  [
    ...new Set<string>(
      store.productRows.map((product) => customerName(product).trim()).filter(Boolean),
    ),
  ]
    .sort()
    .map((customer) => ({ label: customer, value: customer })),
);

const modelOptions = computed(() => {
  const customerFilteredProducts = selectedCustomers.value.length
    ? store.productRows.filter((product) =>
        selectedCustomers.value.includes(customerName(product).trim()),
      )
    : store.productRows;

  return customerFilteredProducts.map((product) => ({
    label: product.sku || product.name,
    value: product.id,
  }));
});

// Clear invalid product selections whenever selected customers change
watch(selectedCustomers, (newCustomers) => {
  if (!newCustomers.length) return;
  const validIds = new Set(
    store.productRows
      .filter((product) => newCustomers.includes(customerName(product).trim()))
      .map((product) => product.id),
  );
  selectedModels.value = selectedModels.value.filter((id) => validIds.has(id));
});

const filteredExportProducts = computed(() =>
  store.productRows.filter((product) => {
    const customer = customerName(product).trim();
    const matchesCustomer =
      !selectedCustomers.value.length || selectedCustomers.value.includes(customer);
    if (!matchesCustomer) return false;

    const matchesModel = !selectedModels.value.length || selectedModels.value.includes(product.id);
    return matchesModel;
  }),
);

function openExportDialog() {
  selectedCustomers.value = [];
  selectedModels.value = [];
  exportDialogOpen.value = true;
}

function exportReport() {
  if (isExporting.value) return;
  isExporting.value = true;

  try {
    const headers = [
      'No',
      'Kode Barang',
      'Spec / Model',
      'Customer / PT',
      'Stok Awal',
      'Barang Masuk',
      'Barang Keluar',
      'Stok Akhir',
      'Status',
    ];

    const rows = filteredExportProducts.value.map((product, index) => {
      const incomingQty = store.transactions
        .filter((t) => t.productId === product.id && t.type === 'IN')
        .reduce((sum, t) => sum + t.quantity, 0);
      const outgoingQty = store.transactions
        .filter((t) => t.productId === product.id && t.type === 'OUT')
        .reduce((sum, t) => sum + t.quantity, 0);

      const threshold = product.minStock > 0 ? product.minStock : 10;
      const status =
        product.stock <= 0 ? 'Habis' : product.stock <= threshold ? 'Menipis' : 'Tersedia';

      return [
        index + 1,
        product.sku || product.name,
        product.spec || '-',
        customerName(product).trim() || '-',
        product.initialStock,
        incomingQty,
        outgoingQty,
        product.stock,
        status,
      ];
    });

    const worksheetData = [headers, ...rows];
    const worksheet = XLSX.utils.aoa_to_sheet(worksheetData);

    // Calculate auto column widths
    worksheet['!cols'] = headers.map((_, colIndex) => {
      let maxLen = 0;
      for (const row of worksheetData) {
        const cellValue = row[colIndex];
        const str = cellValue != null ? String(cellValue) : '';
        if (str.length > maxLen) maxLen = str.length;
      }
      return { wch: Math.max(maxLen + 4, 10) };
    });

    // Freeze header row
    worksheet['!views'] = [{ state: 'frozen', ySplit: 1 }];
    worksheet['!freeze'] = { xSplit: 0, ySplit: 1 };

    // Set bold style for header cells
    for (let c = 0; c < headers.length; c++) {
      const cellRef = XLSX.utils.encode_cell({ r: 0, c });
      if (worksheet[cellRef]) {
        worksheet[cellRef].s = { font: { bold: true } };
      }
    }

    const workbook = XLSX.utils.book_new();
    const sanitizedSheetName =
      (reportTitle.value.trim() || 'Inventory Report').replace(/[\\/?*[\]:]/g, '').slice(0, 31) ||
      'Sheet1';
    XLSX.utils.book_append_sheet(workbook, worksheet, sanitizedSheetName);

    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const filename = `inventory-report-${yyyy}-${mm}-${dd}.xlsx`;

    XLSX.writeFile(workbook, filename);

    exportDialogOpen.value = false;
    Notify.create({
      type: 'positive',
      message: `Laporan berhasil diunduh (${filename}).`,
      icon: 'download_done',
    });
  } catch (error) {
    console.error('[ReportsPage] Export Excel error:', error);
    Notify.create({
      type: 'negative',
      message: 'Gagal mengekspor laporan Excel. Silakan coba lagi.',
      icon: 'error',
    });
  } finally {
    isExporting.value = false;
  }
}

// ── Print logic (terpisah dari Export Excel) ──────────────────────────────────

const printModelOptions = computed(() => {
  const customerFilteredProducts = printSelectedCustomers.value.length
    ? store.productRows.filter((product) =>
        printSelectedCustomers.value.includes(customerName(product).trim()),
      )
    : store.productRows;

  return customerFilteredProducts.map((product) => ({
    label: product.sku || product.name,
    value: product.id,
  }));
});

// Clear invalid print model selections whenever print customer filter changes
watch(printSelectedCustomers, (newCustomers) => {
  if (!newCustomers.length) return;
  const validIds = new Set(
    store.productRows
      .filter((product) => newCustomers.includes(customerName(product).trim()))
      .map((product) => product.id),
  );
  printSelectedModels.value = printSelectedModels.value.filter((id) => validIds.has(id));
});

const filteredPrintProducts = computed(() =>
  store.productRows.filter((product) => {
    const customer = customerName(product).trim();
    const matchesCustomer =
      !printSelectedCustomers.value.length || printSelectedCustomers.value.includes(customer);
    if (!matchesCustomer) return false;

    const matchesModel =
      !printSelectedModels.value.length || printSelectedModels.value.includes(product.id);
    return matchesModel;
  }),
);

function openPrintDialog() {
  printSelectedCustomers.value = [];
  printSelectedModels.value = [];
  printDialogOpen.value = true;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>'"/]/g, (ch) => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;',
      '/': '&#x2F;',
    };
    return map[ch] ?? ch;
  });
}

function printReport() {
  if (isPrinting.value) return;
  isPrinting.value = true;
  printDialogOpen.value = false;

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    Notify.create({
      type: 'negative',
      message:
        'Tidak dapat membuka jendela print. Mohon izinkan pop-up pada browser dan coba lagi.',
      icon: 'error',
    });
    isPrinting.value = false;
    return;
  }

  const products = filteredPrintProducts.value;
  const title = printTitle.value.trim();
  const now = new Date();

  const dateStr = escapeHtml(
    now.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }),
  );

  const tableRows = products.length
    ? products
        .map((product, index) => {
          return `<tr>
            <td>${index + 1}</td>
            <td>${escapeHtml(product.sku || product.name)}</td>
            <td>${escapeHtml(product.spec || '-')}</td>
            <td>${escapeHtml(customerName(product).trim() || '-')}</td>
            <td class="num">${product.stock}</td>
            <td>${dateStr}</td>
          </tr>`;
        })
        .join('')
    : '<tr><td colspan="6" class="empty">Tidak ada produk yang sesuai dengan filter yang dipilih.</td></tr>';

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #17212b; margin: 32px; font-size: 12px; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    .subtitle { color: #667085; margin: 0 0 20px; font-size: 11px; }
    table { border-collapse: collapse; width: 100%; font-size: 11px; }
    th, td { border: 1px solid #c0c7d0; padding: 6px 8px; text-align: left; }
    th { background: #f0f2f5; font-weight: 700; }
    .num { text-align: right; }
    .empty { text-align: center; color: #667085; }
    @media print {
      body { margin: 15mm; }
      table { page-break-inside: auto; }
      tr { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <p class="subtitle">Dicetak pada ${escapeHtml(now.toLocaleString('id-ID'))}</p>
  <table>
    <thead>
      <tr>
        <th>No</th>
        <th>Kode Barang</th>
        <th>Spec / Model</th>
        <th>Customer / PT</th>
        <th>Stok Akhir</th>
        <th>Tanggal</th>
      </tr>
    </thead>
    <tbody>${tableRows}</tbody>
  </table>
</body>
</html>`;

  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();

  window.setTimeout(() => {
    printWindow.print();
    printWindow.close();
    isPrinting.value = false;
  }, 300);

  Notify.create({
    type: 'positive',
    message: 'Laporan siap dicetak. Pilih printer atau "Save as PDF" di dialog print.',
    icon: 'print',
  });
}
</script>
