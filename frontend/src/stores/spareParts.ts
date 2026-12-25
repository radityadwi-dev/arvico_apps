import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { sparePartService, type MovementInput, type SparePartInput } from '@/services/spare-part';
import type { MonthlySparePartUsage, SparePart, SparePartMovement } from '@/types/spare-part';

export const useSparePartStore = defineStore('spareParts', () => {
  const parts = ref<SparePart[]>([]);
  const movements = ref<SparePartMovement[]>([]);
  const report = ref<MonthlySparePartUsage[]>([]);
  const loading = ref(false);
  const movementLoading = ref(false);
  const reportLoading = ref(false);
  const totalMovements = ref(0);

  const partById = (id: number) => parts.value.find((part) => part.id === id);
  const totalStock = computed(() => parts.value.reduce((sum, part) => sum + part.currentStock, 0));

  async function loadParts(params: { search?: string; specification?: string } = {}) {
    loading.value = true;
    try {
      parts.value = (await sparePartService.list(params)).data;
    } finally {
      loading.value = false;
    }
  }

  async function createPart(input: SparePartInput) {
    const created = await sparePartService.create(input);
    parts.value = [...parts.value, created];
    return created;
  }

  async function updatePart(id: number, input: SparePartInput) {
    const updated = await sparePartService.update(id, input);
    const index = parts.value.findIndex((part) => part.id === id);
    if (index >= 0) parts.value[index] = updated;
    return updated;
  }

  async function recordIn(input: MovementInput) {
    const movement = await sparePartService.createIn(input);
    await loadParts();
    return movement;
  }

  async function recordOut(input: MovementInput) {
    const movement = await sparePartService.createOut(input);
    await loadParts();
    return movement;
  }

  async function recordAdjustment(input: MovementInput & { direction: 'INCREASE' | 'DECREASE' }) {
    const movement = await sparePartService.createAdjustment(input);
    await loadParts();
    return movement;
  }

  async function loadMovements(params: {
    sparePartId?: number | undefined;
    from?: string | undefined;
    to?: string | undefined;
    search?: string | undefined;
    movementType?: string | undefined;
    page: number;
    limit: number;
  }) {
    movementLoading.value = true;
    try {
      const response = await sparePartService.movements(params);
      movements.value = response.data;
      totalMovements.value = response.meta?.total ?? response.data.length;
      return response;
    } finally {
      movementLoading.value = false;
    }
  }

  async function loadReport(params: {
    year: number;
    specification?: string | undefined;
    search?: string | undefined;
  }) {
    reportLoading.value = true;
    try {
      report.value = await sparePartService.monthly(params);
    } finally {
      reportLoading.value = false;
    }
    return report.value;
  }

  return {
    parts,
    movements,
    report,
    loading,
    movementLoading,
    reportLoading,
    totalMovements,
    totalStock,
    partById,
    loadParts,
    createPart,
    updatePart,
    recordIn,
    recordOut,
    recordAdjustment,
    loadMovements,
    loadReport,
  };
});
