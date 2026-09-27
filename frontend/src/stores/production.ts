import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

export interface ProductionOrder {
  id: number;
  poNumber: string;
  productId: number;
  customer: string;
  wireSteel: string;
  pcsKg: number;
  /** Planned PO quantity; never a substitute for warehouse stock. */
  targetQuantity?: number | undefined;
}

type LegacyProductionOrder = Omit<ProductionOrder, 'targetQuantity'> & {
  targetFinishGood?: number | undefined;
};

const STORAGE_KEY = 'production_orders';
const LEGACY_STORAGE_KEY = 'production_entries';

function isFiniteOptionalNumber(value: unknown): value is number | undefined {
  return value === undefined || (typeof value === 'number' && Number.isFinite(value));
}

function isOrderShape(value: unknown): value is LegacyProductionOrder {
  if (!value || typeof value !== 'object') return false;
  const order = value as Partial<LegacyProductionOrder & ProductionOrder>;
  return (
    Number.isInteger(order.id) &&
    typeof order.poNumber === 'string' &&
    Boolean(order.poNumber.trim()) &&
    Number.isInteger(order.productId) &&
    typeof order.customer === 'string' &&
    Boolean(order.customer.trim()) &&
    typeof order.wireSteel === 'string' &&
    typeof order.pcsKg === 'number' &&
    Number.isFinite(order.pcsKg) &&
    order.pcsKg > 0 &&
    isFiniteOptionalNumber(order.targetQuantity) &&
    isFiniteOptionalNumber(order.targetFinishGood)
  );
}

function normalizeStoredOrder(
  order: LegacyProductionOrder & Partial<ProductionOrder>,
): ProductionOrder {
  return {
    id: order.id,
    poNumber: order.poNumber.trim(),
    productId: order.productId,
    customer: order.customer.trim(),
    wireSteel: order.wireSteel.trim(),
    pcsKg: order.pcsKg,
    targetQuantity: order.targetQuantity ?? order.targetFinishGood,
  };
}

/** Keeps the old key intact and only migrates legacy entries linked to a Product. */
function migrateLegacyEntries(): ProductionOrder[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    const legacy: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(legacy)) return [];
    return legacy.flatMap((entry, index) => {
      if (!entry || typeof entry !== 'object') return [];
      const value = entry as Record<string, unknown>;
      if (
        !Number.isInteger(value.linkedProductId) ||
        typeof value.poNumber !== 'string' ||
        !value.poNumber.trim() ||
        typeof value.customer !== 'string' ||
        !value.customer.trim() ||
        typeof value.wireSteelSpec !== 'string' ||
        typeof value.pcsKg !== 'number' ||
        !Number.isFinite(value.pcsKg) ||
        value.pcsKg <= 0
      )
        return [];
      return [
        {
          id: Number.isInteger(value.id) ? Number(value.id) : index + 1,
          poNumber: value.poNumber.trim(),
          productId: Number(value.linkedProductId),
          customer: value.customer.trim(),
          wireSteel: value.wireSteelSpec.trim(),
          pcsKg: value.pcsKg,
        },
      ];
    });
  } catch {
    return [];
  }
}

function readOrders(): ProductionOrder[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw !== null) {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.every(isOrderShape)) {
        const orders = parsed.map(normalizeStoredOrder);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
        return orders;
      }
    }
  } catch {
    /* legacy and inventory keys are never changed here */
  }
  const migrated = migrateLegacyEntries();
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
  } catch {
    /* in-memory fallback */
  }
  return migrated;
}

export const useProductionStore = defineStore('production', () => {
  const orders = ref<ProductionOrder[]>(readOrders());
  const customers = computed(() =>
    [...new Set(orders.value.map((order) => order.customer))].sort((a, b) => a.localeCompare(b)),
  );
  function persist() {
    if (typeof window !== 'undefined')
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(orders.value));
  }
  function validate(input: Omit<ProductionOrder, 'id'>) {
    if (!Number.isInteger(input.productId) || input.productId <= 0)
      throw new Error('Product is required');
    if (!input.poNumber.trim()) throw new Error('PO is required');
    if (!input.customer.trim()) throw new Error('Customer is required');
    if (!input.wireSteel.trim()) throw new Error('Wire Steel is required');
    if (!Number.isFinite(input.pcsKg) || input.pcsKg <= 0)
      throw new Error('PCS/KG must be greater than zero');
    if (
      input.targetQuantity !== undefined &&
      (!Number.isFinite(input.targetQuantity) || input.targetQuantity < 0)
    )
      throw new Error('Target PO cannot be negative');
  }
  function normalize(input: Omit<ProductionOrder, 'id'>): Omit<ProductionOrder, 'id'> {
    return {
      ...input,
      poNumber: input.poNumber.trim(),
      customer: input.customer.trim(),
      wireSteel: input.wireSteel.trim(),
    };
  }
  function addOrder(input: Omit<ProductionOrder, 'id'>) {
    validate(input);
    const id = orders.value.reduce((max, order) => Math.max(max, order.id), 0) + 1;
    orders.value.push({ ...normalize(input), id });
    persist();
  }
  function updateOrder(id: number, input: Omit<ProductionOrder, 'id'>) {
    const index = orders.value.findIndex((order) => order.id === id);
    if (index === -1) throw new Error('Production order not found');
    validate(input);
    orders.value[index] = { ...normalize(input), id };
    persist();
  }
  function deleteOrder(id: number) {
    const index = orders.value.findIndex((order) => order.id === id);
    if (index === -1) throw new Error('Production order not found');
    orders.value.splice(index, 1);
    persist();
  }
  return { orders, customers, addOrder, updateOrder, deleteOrder };
});
