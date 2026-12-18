export type TransactionType = 'IN' | 'OUT'

export interface Customer {
  id: number
  customerCode: string | null
  name: string
  code: string | null
  createdAt: string
  updatedAt: string
}

export interface Product {
  id: number
  sku: string
  name: string
  spec: string
  description: string
  category: string
  minStock: number
  price: number | null
  customerId: number | null
  initialStock: number
  currentStock: number
  unit: string
  createdAt: string
  updatedAt: string
}

export interface ProductionOrder {
  id: number
  poNumber: string
  customerId: number
  customerName: string
  customerIds: number[]
  customerNames: string[]
  productId: number
  product: Pick<Product, 'id' | 'sku' | 'name' | 'unit' | 'currentStock'>
  wireSteel: string
  pcsPerKg: number
  targetQuantity: number
  price: number | null
  scheduleDelivery: string | null
  totalDelivered: number
  remainingQuantity: number
  deliveryStatus: 'OPEN' | 'DELIVERED' | 'OVER_DELIVERED'
  finishGood: number
  doNumbers: string[]
  amount: number | null
  createdAt: string
  updatedAt: string
  transactions: Array<Pick<StockTransaction, 'id' | 'type' | 'quantity' | 'date' | 'doNumber'>>
}

export interface StockTransaction {
  id: number
  productId: number
  productionOrderId: number | null
  type: TransactionType
  quantity: number
  date: string
  doNumber: string | null
  note: string | null
  createdAt: string
  updatedAt: string
}

export interface ListResult<T> {
  data: T[]
  total: number
}
