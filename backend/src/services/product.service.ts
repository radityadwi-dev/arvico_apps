import { AppError } from '../middleware/errorHandler'
import { CustomerRepository } from '../repositories/customer.repository'
import { ProductRepository } from '../repositories/product.repository'
import type { Pool } from 'pg'
export type ProductInput = {
  sku: string
  name: string
  spec: string
  description: string
  category: string
  minStock: number
  price: number | null
  customerId?: number | null
  initialStock: number
  unit: string
}
export class ProductService {
  constructor(
    private readonly database: Pick<Pool, 'connect'>,
    private readonly products: ProductRepository,
    private readonly customers: CustomerRepository,
  ) {}
  list() {
    return this.products.list()
  }
  async get(id: number) {
    const product = await this.products.findById(id)
    if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product was not found')
    return product
  }
  private async validateCustomer(customerId?: number | null) {
    if (customerId !== undefined && customerId !== null && !(await this.customers.findById(customerId)))
      throw new AppError(400, 'INVALID_CUSTOMER', 'Customer was not found')
  }
  async create(input: ProductInput) {
    await this.validateCustomer(input.customerId)
    try {
      return await this.products.create(input)
    } catch (error) {
      if (isUniqueViolation(error)) throw new AppError(409, 'PRODUCT_SKU_ALREADY_EXISTS', 'Product SKU already exists')
      throw error
    }
  }
  async update(id: number, input: ProductInput) {
    const existing = await this.get(id)
    if (existing.initialStock !== input.initialStock && (await this.products.hasTransactions(id)))
      throw new AppError(409, 'INITIAL_STOCK_LOCKED', 'Initial stock cannot be changed after stock transactions exist')
    await this.validateCustomer(input.customerId)
    try {
      return (await this.products.update(id, input))!
    } catch (error) {
      if (isUniqueViolation(error)) throw new AppError(409, 'PRODUCT_SKU_ALREADY_EXISTS', 'Product SKU already exists')
      throw error
    }
  }
  async delete(id: number) {
    const client = await this.database.connect()
    try {
      await client.query('BEGIN')
      const result = await new ProductRepository(client).delete(id)
      if (result === 'not_found') throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product was not found')
      if (result === 'has_dependencies') {
        throw new AppError(
          409,
          'PRODUCT_HAS_DEPENDENCIES',
          'Product cannot be deleted because it has existing transactions or production orders.',
        )
      }
      await client.query('COMMIT')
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
