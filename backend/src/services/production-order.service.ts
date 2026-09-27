import { AppError } from '../middleware/errorHandler'
import { CustomerRepository } from '../repositories/customer.repository'
import { ProductRepository } from '../repositories/product.repository'
import { ProductionOrderRepository, type ProductionOrderFilters } from '../repositories/production-order.repository'
export type ProductionOrderInput = {
  poNumber: string
  customerId: number
  productId: number
  wireSteel: string
  pcsPerKg: number
  targetQuantity: number
}
export class ProductionOrderService {
  constructor(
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
  private async validate(input: ProductionOrderInput) {
    if (!(await this.customers.findById(input.customerId)))
      throw new AppError(400, 'INVALID_CUSTOMER', 'Customer was not found')
    if (!(await this.products.findById(input.productId)))
      throw new AppError(400, 'INVALID_PRODUCT', 'Product was not found')
  }
  async create(input: ProductionOrderInput) {
    await this.validate(input)
    try {
      return await this.orders.create(input)
    } catch (error) {
      if (isUniqueViolation(error)) throw new AppError(409, 'PO_NUMBER_ALREADY_EXISTS', 'PO number already exists')
      throw error
    }
  }
  async update(id: number, input: ProductionOrderInput) {
    await this.get(id)
    await this.validate(input)
    try {
      return (await this.orders.update(id, input))!
    } catch (error) {
      if (isUniqueViolation(error)) throw new AppError(409, 'PO_NUMBER_ALREADY_EXISTS', 'PO number already exists')
      throw error
    }
  }
}
function isUniqueViolation(error: unknown): error is { code: string } {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code: string }).code === '23505'
}
