import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { ApiError, api } from '@/services/api';
import type { Customer } from '@/types/domain';

export const useCustomerStore = defineStore('customers', () => {
  const customers = ref<Customer[]>([]);
  const loading = ref(false);
  let loaded = false;
  let loadPromise: Promise<Customer[]> | null = null;

  async function load(force = false) {
    if (loadPromise) {
      const pendingLoad = loadPromise;
      const result = await pendingLoad;
      if (!force) return result;
    }
    if (loaded && !force) return customers.value;

    loading.value = true;
    loadPromise = api
      .get<Customer[]>('/api/customers', { cache: 'no-store' })
      .then((result) => {
        customers.value = result;
        loaded = true;
        return customers.value;
      })
      .catch((error: unknown) => {
        // A raw 304 has no JSON body. Keep an already-populated local list usable.
        if (error instanceof ApiError && error.status === 304 && customers.value.length > 0) {
          loaded = true;
          return customers.value;
        }
        throw error;
      })
      .finally(() => {
        loading.value = false;
        loadPromise = null;
      });

    return loadPromise;
  }

  const options = computed(() =>
    customers.value.map((customer) => ({
      label: `${customer.customerCode} — ${customer.name}`,
      value: customer.id,
    })),
  );
  const getName = (id: number | null | undefined) =>
    customers.value.find((customer) => customer.id === id)?.name ?? '';

  async function createOrGet(name: string) {
    const normalized = name.trim();
    if (!normalized) throw new Error('Nama customer wajib diisi');
    const existing = customers.value.find(
      (customer) => customer.name.toLowerCase() === normalized.toLowerCase(),
    );
    if (existing) return existing;
    try {
      const created = await api.post<Customer>('/api/customers', { name: normalized });
      await load(true);
      return customers.value.find((customer) => customer.id === created.id) ?? created;
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 409) throw error;
      await load(true);
      const concurrent = customers.value.find(
        (customer) => customer.name.toLowerCase() === normalized.toLowerCase(),
      );
      if (!concurrent) throw error;
      return concurrent;
    }
  }

  async function updateCustomer(id: number, input: { name: string; code?: string }) {
    const updated = await api.put<Customer>(`/api/customers/${id}`, {
      name: input.name.trim(),
      ...(input.code?.trim() ? { code: input.code.trim() } : {}),
    });
    await load(true);
    return customers.value.find((customer) => customer.id === updated.id) ?? updated;
  }

  return { customers, options, loading, getName, load, createOrGet, updateCustomer };
});
