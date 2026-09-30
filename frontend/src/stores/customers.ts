import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { ApiError, api } from '@/services/api';
import type { Customer } from '@/types/domain';

export const useCustomerStore = defineStore('customers', () => {
  const customers = ref<Customer[]>([]);
  const loading = ref(false);
  let loaded = false;

  async function load(force = false) {
    if (loaded && !force) return customers.value;
    if (loading.value) return customers.value;
    loading.value = true;
    try {
      customers.value = await api.get<Customer[]>('/api/customers');
      loaded = true;
      return customers.value;
    } finally {
      loading.value = false;
    }
  }

  const options = computed(() =>
    customers.value.map((customer) => ({ label: customer.name, value: customer.id })),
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
      customers.value.push(created);
      loaded = true;
      return created;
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

  return { customers, options, loading, getName, load, createOrGet };
});
