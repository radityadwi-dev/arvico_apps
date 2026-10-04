import { AppError } from '../middleware/errorHandler'
import { CustomerRepository } from '../repositories/customer.repository'
import { ProductRepository } from '../repositories/product.repository'
import { ProductionOrderRepository, type ProductionOrderFilters } from '../repositories/production-order.repository'
import type { Pool, PoolClient } from 'pg'
export type ProductionOrderInput = {
  poNumber: string
  customerId: number
  productId: number
  wireSteel: string
  pcsPerKg: number
  targetQuantity: number
  price: number | null
  scheduleDelivery: Date | null
}
export class ProductionOrderService {
  constructor(
    private readonly database: Pick<Pool, 'connect'>,
    private readonly orders: ProductionOrderRepository,
    private readonly customers: CustomerRepository,
    private readonly products: ProductRepository,
  ) {}
  list(filters: ProductionOrderFilters) {
    return this.orders.list(filters)
  }
  async get(id: number) {
    const order = await this.orders.findById(id)
    if (!order) throw new AppError(404, 'PRODUCTION_ORDER_NOT_FOUND', 'Production order was not found')
    return order
  }
  private async validate(input: ProductionOrderInput, customers = this.customers, products = this.products) {
    if (!(await customers.findById(input.customerId)))
      throw new AppError(400, 'INVALID_CUSTOMER', 'Customer was not found')
    if (!(await products.findById(input.productId))) throw new AppError(400, 'INVALID_PRODUCT', 'Product was not found')
  }
  async create(input: ProductionOrderInput) {
    return this.withTransaction(async (client) => {
      const orders = new ProductionOrderRepository(client)
      await this.validate(input, new CustomerRepository(client), new ProductRepository(client))
      try {
        return await orders.create(input)
      } catch (error) {
        if (isUniqueViolation(error)) throw new AppError(409, 'PO_NUMBER_ALREADY_EXISTS', 'PO number already exists')
        throw error
      }
    })
  }
  async update(id: number, input: ProductionOrderInput) {
    return this.withTransaction(async (client) => {
      const orders = new ProductionOrderRepository(client)
      if (!(await orders.findById(id)))
        throw new AppError(404, 'PRODUCTION_ORDER_NOT_FOUND', 'Production order was not found')
      await this.validate(input, new CustomerRepository(client), new ProductRepository(client))
      try {
        return (await orders.update(id, input))!
      } catch (error) {
        if (isUniqueViolation(error)) throw new AppError(409, 'PO_NUMBER_ALREADY_EXISTS', 'PO number already exists')
        throw error
      }
    })
  }
  async delete(id: number) {
    return this.withTransaction(async (client) => {
      const result = await new ProductionOrderRepository(client).delete(id)
      if (result === 'not_found')
        throw new AppError(404, 'PRODUCTION_ORDER_NOT_FOUND', 'Production order was not found')
      if (result === 'has_transactions') {
        throw new AppError(
          409,
          'PRODUCTION_ORDER_HAS_TRANSACTIONS',
          'Production Order cannot be deleted because it has related transactions.',
        )
      }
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
}
function isUniqueViolation(error: unknown): error is { code: string } {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code: string }).code === '23505'
}
