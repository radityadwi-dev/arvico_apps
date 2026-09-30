import { AppError } from '../middleware/errorHandler'
import { CustomerRepository } from '../repositories/customer.repository'
export class CustomerService {
  constructor(private readonly customers: CustomerRepository) {}
  list() {
    return this.customers.list()
  }
  async get(id: number) {
    const customer = await this.customers.findById(id)
    if (!customer) throw new AppError(404, 'CUSTOMER_NOT_FOUND', 'Customer was not found')
    return customer
  }
  async create(input: { name: string; code?: string }) {
    const existing = await this.customers.findByName(input.name)
    if (existing) throw new AppError(409, 'CUSTOMER_ALREADY_EXISTS', 'A customer with this name already exists')
    try {
      return await this.customers.create(input)
    } catch (error) {
      if (isUniqueViolation(error))
        throw new AppError(409, 'CUSTOMER_ALREADY_EXISTS', 'A customer with this name already exists')
      throw error
    }
  }
  async update(id: number, input: { name: string; code?: string }) {
    await this.get(id)
    const existing = await this.customers.findByName(input.name)
    if (existing && existing.id !== id)
      throw new AppError(409, 'CUSTOMER_ALREADY_EXISTS', 'A customer with this name already exists')
    return this.customers.update(id, input)
  }
}

function isUniqueViolation(error: unknown): error is { code: string } {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code: string }).code === '23505'
}
