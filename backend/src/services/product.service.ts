import { AppError } from '../middleware/errorHandler'
import { CustomerRepository } from '../repositories/customer.repository'
import { ProductRepository } from '../repositories/product.repository'
export type ProductInput = { sku: string; name: string; spec: string; customerId?: number | null; initialStock: number; unit: string }
export class ProductService {
  constructor(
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
    await this.get(id)
    await this.validateCustomer(input.customerId)
    try {
      return (await this.products.update(id, input))!
    } catch (error) {
      if (isUniqueViolation(error)) throw new AppError(409, 'PRODUCT_SKU_ALREADY_EXISTS', 'Product SKU already exists')
      throw error
    }
  }
}
function isUniqueViolation(error: unknown): error is { code: string } {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code: string }).code === '23505'
}
