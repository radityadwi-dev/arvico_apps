import { api } from '@/services/api';
import type {
  AdjustmentDirection,
  MonthlySparePartUsage,
  SparePart,
  SparePartMovement,
} from '@/types/spare-part';

export type SparePartInput = {
  name: string;
  specification: string;
  unit: string;
  minStock: number;
};

export type MovementInput = {
  sparePartId: number;
  quantity: number;
  transactionDate: string;
  notes: string;
};

export const sparePartService = {
  list: (params: { search?: string; specification?: string } = {}) => {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.specification) query.set('specification', params.specification);

    return api.getWithMeta<SparePart[]>(`/api/spare-parts/stock${query.size ? `?${query}` : ''}`);
  },
  get: (id: number) => api.get<SparePart>(`/api/spare-parts/${id}`),
  create: (input: SparePartInput) => api.post<SparePart>('/api/spare-parts', input),
  update: (id: number, input: SparePartInput) =>
    api.patch<SparePart>(`/api/spare-parts/${id}`, input),
  stock: (id: number) =>
    api.get<{ sparePartId: number; currentStock: number; unit: string; minStock: number }>(
      `/api/spare-parts/${id}/stock`,
    ),
  movements: (params: {
    sparePartId?: number | undefined;
    from?: string | undefined;
    to?: string | undefined;
    search?: string | undefined;
    movementType?: string | undefined;
    page: number;
    limit: number;
  }) => {
    const query = new URLSearchParams({ page: String(params.page), limit: String(params.limit) });
    if (params.sparePartId) query.set('sparePartId', String(params.sparePartId));
    if (params.from) query.set('from', params.from);
    if (params.to) query.set('to', params.to);
    if (params.search) query.set('search', params.search);
    if (params.movementType) query.set('movementType', params.movementType);
    return api.getWithMeta<SparePartMovement[]>(`/api/spare-parts/movements?${query}`);
  },
  createIn: (input: MovementInput) =>
    api.post<SparePartMovement>('/api/spare-parts/movements/in', input),
  createOut: (input: MovementInput) =>
    api.post<SparePartMovement>('/api/spare-parts/movements/out', input),
  createAdjustment: (input: MovementInput & { direction: AdjustmentDirection }) =>
    api.post<SparePartMovement>('/api/spare-parts/movements/adjustment', input),
  monthly: (params: {
    year: number;
    specification?: string | undefined;
    search?: string | undefined;
  }) => {
    const query = new URLSearchParams({ year: String(params.year) });
    if (params.specification) query.set('specification', params.specification);
    if (params.search) query.set('search', params.search);
    return api.get<MonthlySparePartUsage[]>(`/api/spare-parts/reports/monthly?${query}`);
  },
};
