import type { Pool, PoolClient } from 'pg'
import { AppError } from '../middleware/errorHandler'
import { ProductRepository } from '../repositories/product.repository'
import { ProductionOrderRepository } from '../repositories/production-order.repository'
import { TransactionRepository, type TransactionFilters } from '../repositories/transaction.repository'
import type { StockTransaction, TransactionType } from '../types/domain'

export type TransactionInput = {
  productId: number
  productionOrderId?: number | null
  type: TransactionType
  quantity: number
  date: Date
  doNumber?: string | null
  note?: string | null
}
export class TransactionService {
  constructor(
    private readonly database: Pick<Pool, 'connect'>,
    private readonly products: ProductRepository,
    private readonly orders: ProductionOrderRepository,
    private readonly transactions: TransactionRepository,
  ) {}
  list(filters: TransactionFilters = {}) {
    return this.transactions.list(filters)
  }
  async get(id: number) {
    const transaction = await this.transactions.findById(id)
    if (!transaction) throw new AppError(404, 'TRANSACTION_NOT_FOUND', 'Transaction was not found')
    return transaction
  }
  async create(input: TransactionInput) {
    return this.withTransaction(async (client) => {
      const repository = new TransactionRepository(client)
      await this.validate(client, input)
      return repository.create(this.normalize(input))
    })
  }
  async update(id: number, input: TransactionInput) {
    return this.withTransaction(async (client) => {
      const repository = new TransactionRepository(client)
      const existing = await repository.findById(id)
      if (!existing) throw new AppError(404, 'TRANSACTION_NOT_FOUND', 'Transaction was not found')
      await this.lockProducts(client, [existing.productId, input.productId])
      await this.validate(client, input, existing)
      return (await repository.update(id, this.normalize(input)))!
    })
  }
  async delete(id: number) {
    return this.withTransaction(async (client) => {
      const repository = new TransactionRepository(client)
      const existing = await repository.findById(id)
      if (!existing) throw new AppError(404, 'TRANSACTION_NOT_FOUND', 'Transaction was not found')

      const products = new ProductRepository(client)
      const currentStock = await products.lockAndGetStock(existing.productId)
      if (currentStock === null) throw new AppError(400, 'INVALID_PRODUCT', 'Product was not found')
      const resultingStock = currentStock - signedQuantity(existing.type, existing.quantity)
      if (resultingStock < 0)
        throw new AppError(
          409,
          'TRANSACTION_DELETE_WOULD_NEGATIVE_STOCK',
          'Transaction cannot be deleted because it would make stock negative',
        )

      const deleted = await repository.delete(id)
      if (!deleted) throw new AppError(404, 'TRANSACTION_NOT_FOUND', 'Transaction was not found')
      return deleted
    })
  }
  private async withTransaction<T>(operation: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.database.connect()
    try {
      await client.query('BEGIN')
      const result = await operation(client)
      await client.query('COMMIT')
      return result
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }
  private async lockProducts(client: PoolClient, ids: number[]) {
    const uniqueIds = [...new Set(ids)].sort((a, b) => a - b)
    const result = await client.query<{ id: string }>(
      'SELECT id FROM products WHERE id = ANY($1::bigint[]) ORDER BY id FOR UPDATE',
      [uniqueIds],
    )
    if (result.rowCount !== uniqueIds.length) throw new AppError(400, 'INVALID_PRODUCT', 'Product was not found')
  }
  private async validate(client: PoolClient, input: TransactionInput, existing?: StockTransaction) {
    await this.lockProducts(client, [input.productId])
    const orders = new ProductionOrderRepository(client)
    const products = new ProductRepository(client)
    if (input.productionOrderId !== undefined && input.productionOrderId !== null) {
      const orderProductId = await orders.findProductId(input.productionOrderId)
      if (orderProductId === null) throw new AppError(400, 'INVALID_PRODUCTION_ORDER', 'Production order was not found')
      if (orderProductId !== input.productId)
        throw new AppError(
          400,
          'PRODUCTION_ORDER_PRODUCT_MISMATCH',
          'Production order does not belong to the selected product',
        )
    }
    if (input.type === 'OUT') {
      if (!input.productionOrderId)
        throw new AppError(400, 'PRODUCTION_ORDER_REQUIRED', 'Production order is required for Stock OUT')
      const currentStock = await products.lockAndGetStock(input.productId)
      const existingEffect =
        existing && existing.productId === input.productId ? signedQuantity(existing.type, existing.quantity) : 0
      const availableStock = (currentStock ?? 0) - existingEffect
      if (input.quantity > availableStock)
        throw new AppError(409, 'INSUFFICIENT_STOCK', 'Stock OUT would result in negative stock')
    }
  }
  private normalize(input: TransactionInput): Omit<StockTransaction, 'id' | 'createdAt' | 'updatedAt'> {
    return {
      productId: input.productId,
      productionOrderId: input.productionOrderId ?? null,
      type: input.type,
      quantity: input.quantity,
      date: input.date.toISOString(),
      doNumber: input.type === 'OUT' ? input.doNumber?.trim() || null : null,
      note: input.note?.trim() || null,
    }
  }
}
function signedQuantity(type: TransactionType, quantity: number) {
  return type === 'IN' ? quantity : -quantity
}
