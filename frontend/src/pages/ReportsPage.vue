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
        <q-btn
          outline
          color="primary"
          icon="print"
          label="Print Stock Card"
          no-caps
          :disable="isStockCardBusy || !stockCardProductOptions.length"
          @click="openStockCardDialog('print')"
        />
        <q-btn
          outline
          color="primary"
          icon="download"
          label="Export Stock Card"
          no-caps
          :disable="isStockCardBusy || !stockCardProductOptions.length"
          @click="openStockCardDialog('export')"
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
              option-label="label"
              option-value="value"
              label="Filter by customer"
              hint="Leave empty to include all customers"
              :options="customerOptions"
              :disable="isExporting || !customerOptions.length"
            />
            <q-select
              v-model="selectedExportPeriod"
              outlined
              emit-value
              map-options
              label="Filter by month"
              :options="reportPeriodOptions"
              :disable="isExporting"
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
              v-model="printSelectedCustomerIds"
              outlined
              multiple
              use-chips
              clearable
              emit-value
              map-options
              option-label="label"
              option-value="value"
              label="Filter by customer"
              hint="Leave empty to include all customers"
              :options="stockCardCustomerOptions"
              :disable="isPrinting || !stockCardCustomerOptions.length"
            >
              <template #selected-item="scope">
                <q-chip
                  dense
                  removable
                  :tabindex="scope.tabindex"
                  @remove="scope.removeAtIndex(scope.index)"
                >
                  {{ scope.opt.label }}
                </q-chip>
              </template>
            </q-select>
            <q-select
              v-model="selectedPrintPeriod"
              outlined
              emit-value
              map-options
              label="Filter by month"
              :options="reportPeriodOptions"
              :disable="isPrinting"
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
    <q-dialog v-model="stockCardDialogOpen" persistent>
      <q-card style="width: 560px; max-width: 95vw">
        <q-card-section>
          <div class="text-h6">
            {{ stockCardAction === 'print' ? 'Print Stock Card' : 'Export Stock Card' }}
          </div>
          <div class="muted">Pilih Product untuk membuat Stock Card.</div>
        </q-card-section>
        <q-form @submit.prevent="runStockCardAction">
          <q-card-section>
            <div class="row q-col-gutter-md q-mb-md">
              <div class="col-12 col-md-6">
                <q-select
                  v-model="stockCardMonth"
                  outlined
                  emit-value
                  map-options
                  label="Bulan"
                  :options="stockCardMonthOptions"
                  :disable="isStockCardBusy"
                />
              </div>
              <div class="col-12 col-md-6">
                <q-select
                  v-model="stockCardYear"
                  outlined
                  emit-value
                  map-options
                  label="Tahun"
                  :options="stockCardYearOptions"
                  :disable="isStockCardBusy"
                />
              </div>
            </div>
            <q-select
              v-model="stockCardCustomerId"
              outlined
              emit-value
              map-options
              clearable
              label="Customer"
              hint="Kosongkan untuk menampilkan semua customer"
              :options="stockCardCustomerOptions"
              :disable="isStockCardBusy"
            />
            <q-select
              v-model="stockCardProductIds"
              outlined
              multiple
              use-chips
              emit-value
              map-options
              label="Product"
              hint="Pilih satu atau beberapa product"
              :options="stockCardProductOptions"
              :disable="isStockCardBusy || !stockCardProductOptions.length"
            />
            <q-checkbox
              v-model="stockCardSelectAll"
              label="Select All"
              :disable="isStockCardBusy || !stockCardProductOptions.length"
            />
            <div class="text-caption q-mt-sm">
              {{ stockCardSelectedProducts.length }} Stock Card dipilih
            </div>
            <div class="text-caption q-mt-sm">Periode: {{ stockCardPeriodLabel }}</div>
            <div class="row q-col-gutter-md q-mt-sm text-caption">
              <div class="col-12 col-md-6">
                Saldo awal:
                <strong>{{ formatStockCardNumber(stockCardOpeningTotal) }}</strong>
              </div>
              <div class="col-12 col-md-6">
                Saldo akhir:
                <strong>{{ formatStockCardNumber(stockCardClosingTotal) }}</strong>
              </div>
            </div>
            <div v-if="!stockCardProductOptions.length" class="text-caption text-negative q-mt-sm">
              Tidak ada product untuk customer ini.
            </div>
          </q-card-section>
          <q-card-actions align="right" class="q-pa-md">
            <q-btn
              flat
              label="Cancel"
              no-caps
              :disable="isStockCardBusy"
              @click="stockCardDialogOpen = false"
            />
            <q-btn
              unelevated
              color="primary"
              :icon="stockCardAction === 'print' ? 'print' : 'download'"
              :label="stockCardAction === 'print' ? 'Print' : 'Export'"
              type="submit"
              no-caps
              :loading="isStockCardBusy"
              :disable="isStockCardBusy || !stockCardSelectedProducts.length"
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
const printSelectedCustomerIds = ref<number[]>([]);
const printSelectedModels = ref<number[]>([]);
const selectedExportPeriod = ref('');
const selectedPrintPeriod = ref('');
type StockCardAction = 'print' | 'export';
type StockCardRow = {
  date: string;
  noSj: string;
  incoming: number | null;
  outgoing: number | null;
  balance: number;
  description: string;
};
type StockCardPeriod = { year: number; month: number };
const STOCK_CARD_TIME_ZONE = 'Asia/Jakarta';
const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;
const stockCardMonthLabels = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
function getJakartaPeriod(value: Date | string): StockCardPeriod {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: STOCK_CARD_TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
  }).formatToParts(typeof value === 'string' ? new Date(value) : value);
  return {
    year: Number(parts.find((part) => part.type === 'year')?.value),
    month: Number(parts.find((part) => part.type === 'month')?.value),
  };
}
function jakartaPeriodStart(year: number, month: number) {
  return Date.UTC(year, month - 1, 1) - JAKARTA_OFFSET_MS;
}
function jakartaPeriodEnd(year: number, month: number) {
  return Date.UTC(year, month, 1) - JAKARTA_OFFSET_MS;
}
const currentJakartaPeriod = getJakartaPeriod(new Date());
function reportPeriodKey(period: StockCardPeriod) {
  return `${period.year}-${String(period.month).padStart(2, '0')}`;
}
function reportPeriodFromKey(key: string): StockCardPeriod {
  const parts = key.split('-');
  return { year: Number(parts[0]), month: Number(parts[1]) };
}
const reportPeriodOptions = computed(() => {
  const transactionPeriods = store.transactions.map((transaction) =>
    getJakartaPeriod(transaction.date),
  );
  const earliestPeriod = transactionPeriods.reduce(
    (earliest, period) =>
      period.year < earliest.year ||
      (period.year === earliest.year && period.month < earliest.month)
        ? period
        : earliest,
    currentJakartaPeriod,
  );
  const periods = new Set<string>();
  const cursor = new Date(Date.UTC(earliestPeriod.year, earliestPeriod.month - 1, 1));
  const current = new Date(Date.UTC(currentJakartaPeriod.year, currentJakartaPeriod.month - 1, 1));
  while (cursor <= current) {
    periods.add(
      reportPeriodKey({ year: cursor.getUTCFullYear(), month: cursor.getUTCMonth() + 1 }),
    );
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  periods.add(reportPeriodKey(currentJakartaPeriod));
  return [...periods]
    .sort((a, b) => b.localeCompare(a))
    .map((key) => {
      const period = reportPeriodFromKey(key);
      return {
        label: `${stockCardMonthLabels[period.month - 1]} ${period.year}`,
        value: key,
      };
    });
});
function reportPeriodLabel(key: string) {
  const period = reportPeriodFromKey(key);
  return `${stockCardMonthLabels[period.month - 1]} ${period.year}`;
}
function reportPeriodBounds(key: string) {
  const period = reportPeriodFromKey(key);
  return {
    start: jakartaPeriodStart(period.year, period.month),
    end: jakartaPeriodEnd(period.year, period.month),
  };
}
function reportTransactionsForPeriod(productId: number, periodKey: string) {
  const { start, end } = reportPeriodBounds(periodKey);
  return store.transactions.filter((transaction) => {
    const timestamp = Date.parse(transaction.date);
    return transaction.productId === productId && timestamp >= start && timestamp < end;
  });
}
function reportOpeningBalance(product: (typeof store.productRows)[number], periodKey: string) {
  const { start } = reportPeriodBounds(periodKey);
  return (
    product.initialStock +
    store.transactions
      .filter(
        (transaction) =>
          transaction.productId === product.id && Date.parse(transaction.date) < start,
      )
      .reduce((balance, transaction) => balance + signedTransactionQuantity(transaction), 0)
  );
}
function reportClosingBalance(product: (typeof store.productRows)[number], periodKey: string) {
  return (
    reportOpeningBalance(product, periodKey) +
    reportTransactionsForPeriod(product.id, periodKey).reduce(
      (balance, transaction) => balance + signedTransactionQuantity(transaction),
      0,
    )
  );
}
const stockCardDialogOpen = ref(false);
const stockCardCustomerId = ref<number | null>(null);
const stockCardProductIds = ref<number[]>([]);
const stockCardAction = ref<StockCardAction>('print');
const isStockCardBusy = ref(false);
const stockCardMonth = ref(currentJakartaPeriod.month);
const stockCardYear = ref(currentJakartaPeriod.year);
selectedExportPeriod.value = reportPeriodKey(currentJakartaPeriod);
selectedPrintPeriod.value = reportPeriodKey(currentJakartaPeriod);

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

const stockCardCustomerOptions = computed(() =>
  customerStore.customers.map((customer) => ({
    label: `${customer.customerCode} — ${customer.name}`,
    value: customer.id,
  })),
);
const stockCardProductOptions = computed(() =>
  store.productRows
    .filter(
      (product) =>
        stockCardCustomerId.value === null || product.customerId === stockCardCustomerId.value,
    )
    .map((product) => ({
      label: `${product.name}${product.spec ? ` — ${product.spec}` : ''}`,
      value: product.id,
    })),
);
const stockCardMonthOptions = stockCardMonthLabels.map((label, index) => ({
  label,
  value: index + 1,
}));
const stockCardYearOptions = computed(() => {
  const years = new Set<number>([currentJakartaPeriod.year]);
  for (const transaction of store.transactions) years.add(getJakartaPeriod(transaction.date).year);
  return [...years].sort((a, b) => b - a).map((year) => ({ label: String(year), value: year }));
});
const stockCardPeriodLabel = computed(
  () => `${stockCardMonthLabels[stockCardMonth.value - 1]} ${stockCardYear.value}`,
);
const stockCardPeriodStart = computed(() =>
  jakartaPeriodStart(stockCardYear.value, stockCardMonth.value),
);
const stockCardPeriodEnd = computed(() =>
  jakartaPeriodEnd(stockCardYear.value, stockCardMonth.value),
);
const stockCardPeriodTransactions = computed(() =>
  store.transactions.filter((transaction) => {
    const timestamp = Date.parse(transaction.date);
    return timestamp >= stockCardPeriodStart.value && timestamp < stockCardPeriodEnd.value;
  }),
);
const stockCardSelectedProducts = computed(() =>
  store.productRows.filter((product) => stockCardProductIds.value.includes(product.id)),
);
const stockCardOpeningTotal = computed(() =>
  stockCardSelectedProducts.value.reduce(
    (sum, product) => sum + stockCardOpeningBalance(product),
    0,
  ),
);
const stockCardClosingTotal = computed(() =>
  stockCardSelectedProducts.value.reduce(
    (sum, product) => sum + stockCardClosingBalance(product),
    0,
  ),
);
const stockCardSelectAll = computed({
  get: () =>
    stockCardProductOptions.value.length > 0 &&
    stockCardProductOptions.value.every((option) =>
      stockCardProductIds.value.includes(option.value),
    ),
  set: (selected: boolean) => {
    stockCardProductIds.value = selected
      ? stockCardProductOptions.value.map((option) => option.value)
      : [];
  },
});
watch(stockCardCustomerId, () => {
  const validIds = new Set(stockCardProductOptions.value.map((option) => option.value));
  stockCardProductIds.value = stockCardProductIds.value.filter((id) => validIds.has(id));
});
const formatStockCardDate = (value: string) =>
  new Date(value).toLocaleDateString('id-ID', {
    timeZone: STOCK_CARD_TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
const formatStockCardNumber = (value: number) =>
  value.toLocaleString('id-ID', { maximumFractionDigits: 3 });
function stockCardRowsForProduct(product: (typeof store.productRows)[number]): StockCardRow[] {
  let balance = stockCardOpeningBalance(product);
  const rows: StockCardRow[] = [
    {
      date: `01-${String(stockCardMonth.value).padStart(2, '0')}-${stockCardYear.value}`,
      noSj: 'STOCK AWAL',
      incoming: null,
      outgoing: null,
      balance,
      description: `Saldo awal ${stockCardPeriodLabel.value}`,
    },
  ];

  const transactions = stockCardPeriodTransactions.value
    .filter((transaction) => transaction.productId === product.id)
    .slice()
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date) || a.id - b.id);
  for (const transaction of transactions) {
    const isIncoming = transaction.type === 'IN';
    balance += isIncoming ? transaction.quantity : -transaction.quantity;
    rows.push({
      date: formatStockCardDate(transaction.date),
      noSj: isIncoming ? (transaction.note ?? '') : (transaction.doNumber ?? ''),
      incoming: isIncoming ? transaction.quantity : null,
      outgoing: isIncoming ? null : transaction.quantity,
      balance,
      description: '',
    });
  }
  return rows;
}
function signedTransactionQuantity(transaction: (typeof store.transactions)[number]) {
  return transaction.type === 'IN' ? transaction.quantity : -transaction.quantity;
}
function stockCardOpeningBalance(product: (typeof store.productRows)[number]) {
  return (
    product.initialStock +
    store.transactions
      .filter(
        (transaction) =>
          transaction.productId === product.id &&
          Date.parse(transaction.date) < stockCardPeriodStart.value,
      )
      .reduce((balance, transaction) => balance + signedTransactionQuantity(transaction), 0)
  );
}
function stockCardClosingBalance(product: (typeof store.productRows)[number]) {
  return (
    stockCardOpeningBalance(product) +
    stockCardPeriodTransactions.value
      .filter((transaction) => transaction.productId === product.id)
      .reduce((balance, transaction) => balance + signedTransactionQuantity(transaction), 0)
  );
}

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
  selectedExportPeriod.value = reportPeriodKey(currentJakartaPeriod);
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
      const periodTransactions = reportTransactionsForPeriod(
        product.id,
        selectedExportPeriod.value,
      );
      const incomingQty = periodTransactions
        .filter((t) => t.type === 'IN')
        .reduce((sum, t) => sum + t.quantity, 0);
      const outgoingQty = periodTransactions
        .filter((t) => t.type === 'OUT')
        .reduce((sum, t) => sum + t.quantity, 0);
      const openingStock = reportOpeningBalance(product, selectedExportPeriod.value);
      const closingStock = openingStock + incomingQty - outgoingQty;

      const threshold = product.minStock > 0 ? product.minStock : 10;
      return [
        index + 1,
        product.sku || product.name,
        product.spec || '-',
        customerName(product).trim() || '-',
        openingStock,
        incomingQty,
        outgoingQty,
        closingStock,
        closingStock <= 0 ? 'Habis' : closingStock <= threshold ? 'Menipis' : 'Tersedia',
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
    const filename = `inventory-report-${selectedExportPeriod.value}-${yyyy}-${mm}-${dd}.xlsx`;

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
  const customerFilteredProducts = printSelectedCustomerIds.value.length
    ? store.productRows.filter(
        (product) =>
          product.customerId !== null &&
          printSelectedCustomerIds.value.includes(product.customerId),
      )
    : store.productRows;

  return customerFilteredProducts.map((product) => ({
    label: product.sku || product.name,
    value: product.id,
  }));
});

// Clear invalid print model selections whenever print customer filter changes
watch(printSelectedCustomerIds, (customerIds) => {
  if (!customerIds.length) return;
  const validIds = new Set(
    store.productRows
      .filter((product) => product.customerId !== null && customerIds.includes(product.customerId))
      .map((product) => product.id),
  );
  printSelectedModels.value = printSelectedModels.value.filter((id) => validIds.has(id));
});

const filteredPrintProducts = computed(() =>
  store.productRows.filter((product) => {
    const matchesCustomer =
      !printSelectedCustomerIds.value.length ||
      (product.customerId !== null && printSelectedCustomerIds.value.includes(product.customerId));
    if (!matchesCustomer) return false;

    const matchesModel =
      !printSelectedModels.value.length || printSelectedModels.value.includes(product.id);
    return matchesModel;
  }),
);

function openPrintDialog() {
  printSelectedCustomerIds.value = [];
  printSelectedModels.value = [];
  selectedPrintPeriod.value = reportPeriodKey(currentJakartaPeriod);
  printDialogOpen.value = true;
}

async function openStockCardDialog(action: StockCardAction) {
  await Promise.all([store.load(), customerStore.load()]);
  stockCardAction.value = action;
  stockCardCustomerId.value = null;
  stockCardProductIds.value = [];
  stockCardDialogOpen.value = true;
}

function stockCardExportData(product: (typeof store.productRows)[number]) {
  const headers = ['No', 'Tanggal', 'No SJ', 'Masuk', 'Keluar', 'Sisa', 'Keterangan'];
  const rows = stockCardRowsForProduct(product).map((row, index) => [
    index + 1,
    row.date,
    row.noSj,
    row.incoming === null ? '' : formatStockCardNumber(row.incoming),
    row.outgoing === null ? '' : formatStockCardNumber(row.outgoing),
    formatStockCardNumber(row.balance),
    row.description,
  ]);
  return [
    ['Kode Barang', product.name],
    ['Spec Barang', product.spec],
    ['Customer', customerName(product).trim()],
    ['Periode', stockCardPeriodLabel.value],
    ['Saldo Awal', formatStockCardNumber(stockCardOpeningBalance(product))],
    ['Saldo Akhir', formatStockCardNumber(stockCardClosingBalance(product))],
    [],
    headers,
    ...rows,
  ];
}

function exportStockCard() {
  const products = stockCardSelectedProducts.value;
  if (!products.length) return;

  const workbook = XLSX.utils.book_new();
  const usedSheetNames = new Set<string>();
  for (const [index, product] of products.entries()) {
    const worksheet = XLSX.utils.aoa_to_sheet(stockCardExportData(product));
    worksheet['!cols'] = [
      { wch: 8 },
      { wch: 14 },
      { wch: 24 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 20 },
    ];
    const baseName =
      product.name
        .replaceAll('\\', '')
        .replaceAll('/', '')
        .replaceAll('?', '')
        .replaceAll('*', '')
        .replaceAll('[', '')
        .replaceAll(']', '')
        .replaceAll(':', '')
        .slice(0, 25) || `Stock Card ${index + 1}`;
    let sheetName = baseName;
    let suffix = 2;
    while (usedSheetNames.has(sheetName)) sheetName = `${baseName.slice(0, 28)}-${suffix++}`;
    usedSheetNames.add(sheetName);
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  }
  const filename = `stock-cards-${stockCardYear.value}-${String(stockCardMonth.value).padStart(2, '0')}.xlsx`;
  XLSX.writeFile(workbook, filename);
  Notify.create({
    type: 'positive',
    message: `Stock Card berhasil diunduh (${filename}).`,
    icon: 'download_done',
  });
}

function printStockCard() {
  const products = stockCardSelectedProducts.value;
  if (!products.length) return;

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    Notify.create({
      type: 'negative',
      message: 'Tidak dapat membuka jendela print. Mohon izinkan pop-up browser.',
      icon: 'error',
    });
    return;
  }

  const renderStockCardPage = (product: (typeof store.productRows)[number]) => {
    const tableRows = stockCardRowsForProduct(product)
      .map(
        (row, index) => `<tr>
        <td>${index + 1}</td>
        <td>${escapeHtml(row.date)}</td>
        <td>${escapeHtml(row.noSj)}</td>
        <td class="num">${row.incoming === null ? '' : formatStockCardNumber(row.incoming)}</td>
        <td class="num">${row.outgoing === null ? '' : formatStockCardNumber(row.outgoing)}</td>
        <td class="num">${formatStockCardNumber(row.balance)}</td>
        <td>${escapeHtml(row.description)}</td>
      </tr>`,
      )
      .join('');
    return `<section class="stock-card-page">
      <h1>STOCK CARD</h1>
      <table class="meta">
        <tr><td>Kode Barang</td><td>: ${escapeHtml(product.name)}</td></tr>
        <tr><td>Spec Barang</td><td>: ${escapeHtml(product.spec || '-')}</td></tr>
        <tr><td>Customer</td><td>: ${escapeHtml(customerName(product).trim() || '-')}</td></tr>
        <tr><td>Periode</td><td>: ${escapeHtml(stockCardPeriodLabel.value)}</td></tr>
        <tr><td>Saldo Awal</td><td>: ${escapeHtml(formatStockCardNumber(stockCardOpeningBalance(product)))}</td></tr>
        <tr><td>Saldo Akhir</td><td>: ${escapeHtml(formatStockCardNumber(stockCardClosingBalance(product)))}</td></tr>
      </table>
      <table class="card">
        <thead><tr><th>No</th><th>Tanggal</th><th>No SJ</th><th>Masuk</th><th>Keluar</th><th>Sisa</th><th>Keterangan</th></tr></thead>
        <tbody>${tableRows || '<tr><td colspan="7" style="text-align:center">Tidak ada transaksi</td></tr>'}</tbody>
      </table>
    </section>`;
  };
  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Stock Cards</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    body { font-family: Arial, sans-serif; color: #17212b; margin: 0; font-size: 11px; }
    .stock-card-page {
      box-sizing: border-box;
      min-height: 269mm;
      border: 1.5px solid #222;
      padding: 10mm;
      break-after: page;
      page-break-after: always;
    }
    .stock-card-page:last-child {
      break-after: auto;
      page-break-after: auto;
    }
    h1 { text-align: center; font-size: 18px; font-weight: 700; margin: 0 0 18px; }
    .meta { width: 100%; margin-bottom: 18px; }
    .meta td { padding: 3px 0; vertical-align: top; }
    .meta td:first-child { width: 120px; font-weight: 700; }
    table.card { border-collapse: collapse; width: 100%; }
    .card th, .card td { border: 1px solid #333; padding: 6px 7px; }
    .card th { background: #e9edf2; text-align: center; }
    .card td.num { text-align: right; }
    .card td:first-child { text-align: center; width: 34px; }
    tr { page-break-inside: avoid; }
  </style>
</head>
<body>
  ${products.map(renderStockCardPage).join('')}
</body>
</html>`;
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  window.setTimeout(() => {
    printWindow.print();
    printWindow.close();
  }, 300);
}

function runStockCardAction() {
  if (!stockCardSelectedProducts.value.length || isStockCardBusy.value) return;
  isStockCardBusy.value = true;
  try {
    if (stockCardAction.value === 'print') printStockCard();
    else exportStockCard();
    stockCardDialogOpen.value = false;
  } finally {
    isStockCardBusy.value = false;
  }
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
  const periodKey = selectedPrintPeriod.value || reportPeriodKey(currentJakartaPeriod);
  const periodLabel = reportPeriodLabel(periodKey);
  const customerLabel = printSelectedCustomerIds.value.length
    ? printSelectedCustomerIds.value
        .map((id) => {
          const customer = customerStore.customers.find((item) => item.id === id);
          return customer ? `${customer.customerCode} — ${customer.name}` : String(id);
        })
        .join(', ')
    : 'Semua customer';
  const productLabel = printSelectedModels.value.length
    ? products.map((product) => product.sku || product.name).join(', ')
    : 'Semua product';

  const printedAt = escapeHtml(
    now.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }),
  );

  const tableRows = products.length
    ? products
        .map((product, index) => {
          const closingStock = reportClosingBalance(product, periodKey);
          return `<tr>
            <td>${index + 1}</td>
            <td>${escapeHtml(product.sku || product.name)}</td>
            <td>${escapeHtml(product.spec || '-')}</td>
            <td>${escapeHtml(customerName(product).trim() || '-')}</td>
            <td class="num">${closingStock}</td>
            <td>${escapeHtml(periodLabel)}</td>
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
  <p class="subtitle">
    Periode: ${escapeHtml(periodLabel)}<br />
    Customer: ${escapeHtml(customerLabel)}<br />
    Product: ${escapeHtml(productLabel)}<br />
    Dicetak pada ${printedAt}
  </p>
  <table>
    <thead>
      <tr>
        <th>No</th>
        <th>Kode Barang</th>
        <th>Spec / Model</th>
        <th>Customer / PT</th>
        <th>Stok Akhir</th>
        <th>Periode</th>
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
