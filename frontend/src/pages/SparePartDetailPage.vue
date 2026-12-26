<template>
  <q-page class="page-wrap narrow-page">
    <div class="breadcrumb">
      <router-link to="/spare-parts">Spare Part</router-link><q-icon name="chevron_right" />Detail
    </div>
    <div v-if="part" class="page-heading">
      <div>
        <div class="eyebrow">SPARE PART DETAIL</div>
        <h1>{{ part.name }}</h1>
        <p>{{ part.specification || 'No specification' }} · {{ part.unit }}</p>
      </div>
      <q-btn
        outline
        color="primary"
        icon="swap_vert"
        label="Record movement"
        no-caps
        :to="{ name: 'spare-part-movements', query: { sparePartId: part.id } }"
      />
    </div>
    <q-card v-if="detailLoading" flat bordered class="panel empty-state">
      <q-spinner color="primary" size="32px" />
      <div class="q-mt-sm">Loading spare part detail...</div>
    </q-card>
    <q-card v-else-if="loadError" flat bordered class="panel empty-state">
      <div>Spare part detail could not be loaded.</div>
      <q-btn class="q-mt-md" outline color="primary" label="Retry" no-caps @click="loadDetail" />
    </q-card>
    <q-card v-else-if="part" flat bordered class="panel stock-hero q-mb-lg"
      ><q-card-section
        ><div class="muted">Current stock</div>
        <div class="stock-number">{{ formatNumber(part.currentStock) }} {{ part.unit }}</div>
        <div class="q-mt-sm">Minimum stock: {{ formatNumber(part.minStock) }}</div></q-card-section
      ></q-card
    >
    <q-card v-if="!detailLoading && !loadError && part" flat bordered class="panel"
      ><q-card-section
        ><h2>Master information</h2>
        <div class="detail-line">
          <span>Name</span><strong>{{ part.name }}</strong>
        </div>
        <div class="detail-line">
          <span>Specification</span><strong>{{ part.specification || '—' }}</strong>
        </div>
        <div class="detail-line">
          <span>Unit</span><strong>{{ part.unit }}</strong>
        </div>
        <div class="detail-line">
          <span>Status</span
          ><SparePartStatusBadge
            :stock="part.currentStock"
            :min-stock="part.minStock"
          /></div></q-card-section
    ></q-card>
    <q-card v-else-if="!detailLoading && !loadError" flat bordered class="panel"
      ><q-card-section class="empty-state">Spare part was not found.</q-card-section></q-card
    >
  </q-page>
</template>
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import SparePartStatusBadge from '@/components/SparePartStatusBadge.vue';
import { useSparePartStore } from '@/stores/spareParts';
const route = useRoute();
const store = useSparePartStore();
const part = computed(() => store.partById(Number(route.params.id)));
const detailLoading = ref(false);
const loadError = ref(false);
const formatNumber = (value: number) => value.toLocaleString('id-ID', { maximumFractionDigits: 3 });
async function loadDetail() {
  detailLoading.value = true;
  loadError.value = false;
  try {
    if (!part.value) await store.loadParts();
  } catch {
    loadError.value = true;
  } finally {
    detailLoading.value = false;
  }
}
onMounted(loadDetail);
</script>
