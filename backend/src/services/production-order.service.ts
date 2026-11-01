import { AppError } from '../middleware/errorHandler'
import { CustomerRepository } from '../repositories/customer.repository'
import { ProductRepository } from '../repositories/product.repository'
import { ProductionOrderRepository, type ProductionOrderFilters } from '../repositories/production-order.repository'
import type { Pool, PoolClient } from 'pg'
export type ProductionOrderInput = {
  poNumber: string
  customerIds: number[]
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
  getLatestTemplate(productId: number, customerId?: number) {
    return this.orders.findLatestTemplate(productId, customerId)
  }
  async get(id: number) {
    const order = await this.orders.findById(id)
    if (!order) throw new AppError(404, 'PRODUCTION_ORDER_NOT_FOUND', 'Production order was not found')
    return order
  }
  private async validate(input: ProductionOrderInput, customers = this.customers, products = this.products) {
    const customerResults = await Promise.all(input.customerIds.map((id) => customers.findById(id)))
    if (customerResults.some((customer) => !customer))
      throw new AppError(400, 'INVALID_CUSTOMER', 'One or more customers were not found')
    if (!(await products.findById(input.productId))) throw new AppError(400, 'INVALID_PRODUCT', 'Product was not found')
  }
  async create(input: ProductionOrderInput) {
    return this.withTransaction(async (client) => {
      const orders = new ProductionOrderRepository(client)
      await this.validate(input, new CustomerRepository(client), new ProductRepository(client))
      return orders.create(input)
    })
  }
  async update(id: number, input: ProductionOrderInput) {
    return this.withTransaction(async (client) => {
      const orders = new ProductionOrderRepository(client)
      if (!(await orders.findById(id)))
        throw new AppError(404, 'PRODUCTION_ORDER_NOT_FOUND', 'Production order was not found')
      await this.validate(input, new CustomerRepository(client), new ProductRepository(client))
      return (await orders.update(id, input))!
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
