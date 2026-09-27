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
    return this.customers.create(input)
  }
  async update(id: number, input: { name: string; code?: string }) {
    await this.get(id)
    const existing = await this.customers.findByName(input.name)
    if (existing && existing.id !== id)
      throw new AppError(409, 'CUSTOMER_ALREADY_EXISTS', 'A customer with this name already exists')
    return this.customers.update(id, input)
  }
}
