import { ref } from 'vue';
import { defineStore } from 'pinia';
import { api } from '@/services/api';

export interface ProductionOrder {
  id: number;
  createdAt: string;
  poNumber: string;
  productId: number;
  customer: string;
  customerNames: string[];
  customerIds: number[];
  customerId: number;
  wireSteel: string;
  pcsKg: number;
  targetQuantity: number;
  price: number | null;
  scheduleDelivery: string | null;
  totalDelivered: number;
  remainingQuantity: number;
  deliveryStatus: 'OPEN' | 'DELIVERED' | 'OVER_DELIVERED';
  finishGood: number;
  doNumbers: string[];
  amount: number | null;
  product: { id: number; sku: string; name: string; unit: string; currentStock: number };
  transactions: Array<{
    id: number;
    type: 'IN' | 'OUT';
    quantity: number;
    date: string;
    doNumber: string | null;
  }>;
}
export type ProductionInput = {
  poNumber: string;
  productId: number;
  customerIds: number[];
  wireSteel: string;
  pcsKg: number;
  targetQuantity?: number | undefined;
  price: number | null;
  scheduleDelivery: string | null;
};
export type ProductionOrderTemplate = {
  wireSteel: string;
  pcsPerKg: number;
  price: number | null;
};
type BackendOrder = {
  id: number;
  createdAt: string;
  poNumber: string;
  productId: number;
  customerId: number;
  customerName: string;
  customerIds: number[];
  customerNames: string[];
  wireSteel: string;
  pcsPerKg: number;
  targetQuantity: number;
  price: number | null;
  scheduleDelivery: string | null;
  totalDelivered: number;
  remainingQuantity: number;
  deliveryStatus: 'OPEN' | 'DELIVERED' | 'OVER_DELIVERED';
  finishGood: number;
  doNumbers: string[];
  amount: number | null;
  product: { id: number; sku: string; name: string; unit: string; currentStock: number };
  transactions: Array<{
    id: number;
    type: 'IN' | 'OUT';
    quantity: number;
    date: string;
    doNumber: string | null;
  }>;
};
const mapOrder = (o: BackendOrder): ProductionOrder => ({
  id: o.id,
  createdAt: o.createdAt,
  poNumber: o.poNumber,
  productId: o.productId,
  customerId: o.customerId,
  customer: o.customerName,
  customerIds: o.customerIds ?? [o.customerId],
  customerNames: o.customerNames ?? [o.customerName],
  wireSteel: o.wireSteel,
  pcsKg: o.pcsPerKg,
  targetQuantity: o.targetQuantity,
  price: o.price ?? null,
  scheduleDelivery: o.scheduleDelivery ?? null,
  totalDelivered: o.totalDelivered ?? 0,
  remainingQuantity: o.remainingQuantity ?? 0,
  deliveryStatus: o.deliveryStatus ?? 'OPEN',
  finishGood: o.finishGood ?? 0,
  doNumbers: o.doNumbers ?? [],
  amount: o.amount ?? null,
  product: o.product,
  transactions: o.transactions,
});

export const useProductionStore = defineStore('production', () => {
  const orders = ref<ProductionOrder[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  let loaded = false;
  async function load(force = false) {
    if (loading.value || (loaded && !force)) return;
    loading.value = true;
    error.value = null;
    try {
      const orderData = await api.get<BackendOrder[]>('/api/production-orders');
      orders.value = orderData.map(mapOrder);
      loaded = true;
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Gagal mengambil data dari server.';
      throw cause;
    } finally {
      loading.value = false;
    }
  }
  async function ensureLoaded(force = false) {
    if (force || !loaded) await load(force);
  }
  async function addOrder(input: ProductionInput) {
    if (!input.customerIds.length) throw new Error('Customer tidak ditemukan di server');
    const created = await api.post<BackendOrder>('/api/production-orders', {
      poNumber: input.poNumber,
      customerIds: input.customerIds,
      productId: input.productId,
      wireSteel: input.wireSteel,
      pcsPerKg: input.pcsKg,
      targetQuantity: input.targetQuantity ?? 0,
      price: input.price,
      scheduleDelivery: input.scheduleDelivery,
    });
    orders.value.unshift(mapOrder(created));
  }
  async function getLatestTemplate(productId: number, customerId?: number) {
    const params = new URLSearchParams({ productId: String(productId) });
    if (customerId !== undefined) params.set('customerId', String(customerId));
    return api.get<ProductionOrderTemplate>(`/api/production-orders/template?${params.toString()}`);
  }
  async function updateOrder(id: number, input: ProductionInput) {
    if (!input.customerIds.length) throw new Error('Customer tidak ditemukan di server');
    const updated = await api.put<BackendOrder>(`/api/production-orders/${id}`, {
      poNumber: input.poNumber,
      customerIds: input.customerIds,
      productId: input.productId,
      wireSteel: input.wireSteel,
      pcsPerKg: input.pcsKg,
      targetQuantity: input.targetQuantity ?? 0,
      price: input.price,
      scheduleDelivery: input.scheduleDelivery,
    });
    const index = orders.value.findIndex((order) => order.id === id);
    if (index >= 0) orders.value[index] = mapOrder(updated);
  }
  async function deleteOrder(id: number) {
    await api.delete(`/api/production-orders/${id}`);
    orders.value = orders.value.filter((order) => order.id !== id);
  }
  return {
    orders,
    loading,
    error,
    load,
    ensureLoaded,
    addOrder,
    getLatestTemplate,
    updateOrder,
    deleteOrder,
  };
});
