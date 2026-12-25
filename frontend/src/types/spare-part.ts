export type SparePartMovementType = 'IN' | 'OUT' | 'ADJUSTMENT';
export type AdjustmentDirection = 'INCREASE' | 'DECREASE';

export interface SparePart {
  id: number;
  name: string;
  specification: string;
  unit: string;
  minStock: number;
  currentStock: number;
  createdAt: string;
  updatedAt: string;
}

export interface SparePartMovement {
  id: number;
  sparePartId: number;
  movementType: SparePartMovementType;
  quantity: number;
  adjustmentDirection: AdjustmentDirection | null;
  transactionDate: string;
  notes: string | null;
  createdBy: number;
  createdByEmail: string | null;
  sparePartName: string;
  specification: string;
  unit: string;
  createdAt: string;
}

export interface MonthlySparePartUsage {
  sparePartId: number;
  name: string;
  specification: string;
  unit: string;
  january: number;
  february: number;
  march: number;
  april: number;
  may: number;
  june: number;
  july: number;
  august: number;
  september: number;
  october: number;
  november: number;
  december: number;
  totalUsage: number;
  averageUsage: number;
  totalOutTransactions: number;
}
