import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { api } from '@/services/api';
import type { Customer } from '@/types/domain';

export interface ProductionOrder {
  id: number;
  poNumber: string;
  productId: number;
  customer: string;
  customerId: number;
  wireSteel: string;
  pcsKg: number;
  targetQuantity?: number;
}
export type ProductionInput = {
  poNumber: string;
  productId: number;
  customerId: number | null;
  wireSteel: string;
  pcsKg: number;
  targetQuantity?: number | undefined;
};
type BackendOrder = {
  id: number;
  poNumber: string;
  productId: number;
  customerId: number;
  customer: { name: string };
  wireSteel: string;
  pcsPerKg: number;
  targetQuantity: number;
};
const mapOrder = (o: BackendOrder): ProductionOrder => ({
  id: o.id,
  poNumber: o.poNumber,
  productId: o.productId,
  customerId: o.customerId,
  customer: o.customer.name,
  wireSteel: o.wireSteel,
  pcsKg: o.pcsPerKg,
  targetQuantity: o.targetQuantity,
});

export const useProductionStore = defineStore('production', () => {
  const orders = ref<ProductionOrder[]>([]);
  const customersData = ref<Customer[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  let loaded = false;
  const customers = computed(() =>
    customersData.value.map((customer) => customer.name).sort((a, b) => a.localeCompare(b)),
  );
  async function load() {
    if (loading.value) return;
    loading.value = true;
    error.value = null;
    try {
      const [orderData, customerData] = await Promise.all([
        api.get<BackendOrder[]>('/api/production-orders'),
        api.get<Customer[]>('/api/customers'),
      ]);
      orders.value = orderData.map(mapOrder);
      customersData.value = customerData;
      loaded = true;
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Gagal mengambil data dari server.';
      throw cause;
    } finally {
      loading.value = false;
    }
  }
  async function ensureLoaded() {
    if (!loaded) await load();
  }
  async function addOrder(input: ProductionInput) {
    if (!input.customerId) throw new Error('Customer tidak ditemukan di server');
    const created = await api.post<BackendOrder>('/api/production-orders', {
      poNumber: input.poNumber,
      customerId: input.customerId,
      productId: input.productId,
      wireSteel: input.wireSteel,
      pcsPerKg: input.pcsKg,
      targetQuantity: input.targetQuantity ?? 0,
    });
    orders.value.unshift(mapOrder(created));
  }
  async function updateOrder(id: number, input: ProductionInput) {
    if (!input.customerId) throw new Error('Customer tidak ditemukan di server');
    const updated = await api.put<BackendOrder>(`/api/production-orders/${id}`, {
      poNumber: input.poNumber,
      customerId: input.customerId,
      productId: input.productId,
      wireSteel: input.wireSteel,
      pcsPerKg: input.pcsKg,
      targetQuantity: input.targetQuantity ?? 0,
    });
    const index = orders.value.findIndex((order) => order.id === id);
    if (index >= 0) orders.value[index] = mapOrder(updated);
  }
  function deleteOrder(_id: number): never {
    void _id;
    throw new Error('Backend tidak menyediakan endpoint DELETE production order');
  }
  void load().catch(() => undefined);
  return {
    orders,
    customers,
    customersData,
    loading,
    error,
    load,
    ensureLoaded,
    addOrder,
    updateOrder,
    deleteOrder,
  };
});
