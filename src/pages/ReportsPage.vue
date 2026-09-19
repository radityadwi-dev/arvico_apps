<template>
  <q-page class="page-wrap">
    <div class="page-heading">
      <div><div class="eyebrow">INSIGHTS</div><h1>Reports</h1><p>Understand your inventory performance at a glance.</p></div>
      <q-btn outline color="grey-8" icon="download" label="Export report" no-caps :disable="isExporting" @click="openExportDialog" />
    </div>
    <div class="content-grid">
      <q-card flat bordered class="panel"><q-card-section><h2>Stock by category</h2><p class="muted">Current units across your catalog</p><div v-for="item in categoryRows" :key="item.name" class="report-row"><div class="row items-center"><span>{{ item.name }}</span><q-space /><strong>{{ item.total }}</strong></div><q-linear-progress :value="item.total / maxStock" color="primary" track-color="blue-1" rounded class="q-mt-sm" /></div></q-card-section></q-card>
      <q-card flat bordered class="panel"><q-card-section><h2>Movement summary</h2><p class="muted">All recorded transactions</p><div class="movement-number">{{ store.transactions.length }}</div><div class="muted">total movements</div><div class="detail-line q-mt-xl"><span>Stock in</span><strong class="text-positive">{{ incoming }}</strong></div><div class="detail-line"><span>Stock out</span><strong class="text-negative">{{ outgoing }}</strong></div></q-card-section></q-card>
    </div>
    <q-dialog v-model="exportDialogOpen" persistent>
      <q-card style="width: 560px; max-width: 95vw">
        <q-card-section><div class="text-h6">Export report</div><div class="muted">Enter a title for the PDF report.</div></q-card-section>
        <q-form @submit.prevent="exportReport">
          <q-card-section class="q-gutter-y-md">
            <q-input v-model="reportTitle" outlined label="Report title *" autofocus :disable="isExporting" :rules="[(value) => Boolean(value?.trim()) || 'Title is required']" />
            <q-select v-model="selectedCustomers" outlined multiple use-input use-chips hide-selected clearable emit-value map-options label="Filter by customer" hint="Leave empty to include all customers" :options="customerOptions" :disable="isExporting || !customerOptions.length" />
            <q-select v-model="selectedModels" outlined multiple use-input use-chips hide-selected clearable emit-value map-options label="Filter by product code / model" hint="Leave empty to include all models" :options="modelOptions" :disable="isExporting" />
          </q-card-section>
          <q-card-actions align="right" class="q-pa-md"><q-btn flat label="Cancel" no-caps :disable="isExporting" @click="exportDialogOpen = false" /><q-btn unelevated color="primary" icon="picture_as_pdf" label="Export to PDF" type="submit" no-caps :loading="isExporting" :disable="isExporting" /></q-card-actions>
        </q-form>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { Notify } from 'quasar'
import { useInventoryStore } from '@/stores/inventory'

const store = useInventoryStore()
const isExporting = ref(false)
const exportDialogOpen = ref(false)
const reportTitle = ref('Stock Finish Good Report')
const selectedCustomers = ref<string[]>([])
const selectedModels = ref<number[]>([])
const categoryRows = computed(() => [...new Set(store.productRows.map((product) => product.category))].map((name) => ({ name, total: store.productRows.filter((product) => product.category === name).reduce((sum, product) => sum + product.stock, 0) })))
const maxStock = computed(() => Math.max(...categoryRows.value.map((row) => row.total), 1))
const incoming = computed(() => store.transactions.filter((transaction) => transaction.type === 'IN').reduce((sum, transaction) => sum + transaction.quantity, 0))
const outgoing = computed(() => store.transactions.filter((transaction) => transaction.type === 'OUT').reduce((sum, transaction) => sum + transaction.quantity, 0))
const customerOptions = computed(() => [...new Set(store.productRows.map((product) => product.customer.trim()).filter(Boolean))].sort().map((customer) => ({ label: customer, value: customer })))
const modelOptions = computed(() => {
  if (!selectedCustomers.value.length) {
    return store.productRows.map((product) => ({ label: product.sku || product.name, value: product.id }))
  }
  return store.productRows
    .filter((product) => selectedCustomers.value.includes(product.customer.trim()))
    .map((product) => ({ label: product.sku || product.name, value: product.id }))
})

// Clear product selection if it no longer belongs to the selected customer
const clearInvalidProductSelection = () => {
  if (selectedCustomers.value.length && !selectedCustomers.value.includes(store.productRows.find((p) => p.id === selectedModels.value[0])?.customer.trim())) {
    selectedModels.value = []
  }
}

// Watch for changes in selectedCustomers and clear invalid product selection
watch(selectedCustomers, clearInvalidProductSelection)
const exportRows = computed(() => store.productRows
  .filter((product) => (!selectedCustomers.value.length || selectedCustomers.value.includes(product.customer.trim())) && (!selectedModels.value.length || selectedModels.value.includes(product.id)))
  .map((product, index) => ({ number: index + 1, model: product.sku || product.name, stock: `${product.stock.toLocaleString('id-ID')} ${product.unit}`, customer: product.customer || '-' })))

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character] ?? character)
}

function openExportDialog() {
  selectedCustomers.value = []
  selectedModels.value = []
  exportDialogOpen.value = true
}

function exportReport() {
  if (isExporting.value) return
  isExporting.value = true
  exportDialogOpen.value = false
  const printWindow = window.open('', '_blank')
  if (!printWindow) {
    Notify.create({ type: 'negative', message: 'Unable to open the PDF export window. Please allow pop-ups and try again.', icon: 'error' })
    isExporting.value = false
    return
  }
  const rows = exportRows.value.length
    ? exportRows.value.map((row) => `<tr><td>${row.number}</td><td>${escapeHtml(row.model)}</td><td class="number">${escapeHtml(row.stock)}</td><td>${escapeHtml(row.customer)}</td></tr>`).join('')
    : '<tr><td colspan="4" class="empty">No products match the selected filters.</td></tr>'
  const title = reportTitle.value.trim()
  printWindow.document.write(`<!doctype html><html><head><title>${escapeHtml(title)}</title><style>body{font-family:Arial,sans-serif;color:#17212b;margin:32px}h1{font-size:22px;margin:0 0 6px}p{color:#667085;margin:0 0 22px;font-size:12px}table{border-collapse:collapse;width:100%;font-size:12px}th,td{border:1px solid #30343b;padding:8px;text-align:left}th{background:#f0f2f5;font-weight:700}.number{text-align:right}.empty{text-align:center}@media print{body{margin:15mm}table{page-break-inside:auto}tr{page-break-inside:avoid}}</style></head><body><h1>${escapeHtml(title)}</h1><p>Generated ${escapeHtml(new Date().toLocaleString('id-ID'))}</p><table><thead><tr><th>No</th><th>Product Code / Model</th><th>Stock Finish Good</th><th>Customer</th></tr></thead><tbody>${rows}</tbody></table></body></html>`)
  printWindow.document.close()
  printWindow.focus()
  window.setTimeout(() => {
    printWindow.print()
    printWindow.close()
    isExporting.value = false
  }, 250)
  Notify.create({ type: 'positive', message: 'Report ready. Choose “Save as PDF” in the print dialog.', icon: 'picture_as_pdf' })
}
</script>
