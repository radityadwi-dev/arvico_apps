export type TransactionType = 'IN' | 'OUT';
export interface Customer {
  id: number;
  customerCode: string | null;
  name: string;
  createdAt?: string;
  updatedAt?: string;
}
export interface Product {
  id: number;
  sku: string;
  name: string;
  spec: string;
  customerId: number | null;
  category: string;
  unit: string;
  minStock: number;
  price: number | null;
  description: string;
  initialStock: number;
  stock: number;
  currentStock: number;
}
export interface Transaction {
  id: number;
  productId: number;
  type: TransactionType;
  quantity: number;
  date: string;
  doNumber: string | null;
  productionOrderId: number | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}
