import type { Customer, ListResult } from '../types/domain'
import type { Queryable } from './database.types'

type CustomerRow = { id: string; customer_code: string | null; name: string; code: string | null; created_at: Date; updated_at: Date }
const selectCustomer = 'id, customer_code, name, code, created_at, updated_at'
const map = (row: CustomerRow): Customer => ({
  id: Number(row.id),
  customerCode: row.customer_code,
  name: row.name,
  code: row.code,
  createdAt: row.created_at.toISOString(),
  updatedAt: row.updated_at.toISOString(),
})

export class CustomerRepository {
  constructor(private readonly database: Queryable) {}
  async list(): Promise<ListResult<Customer>> {
    const result = await this.database.query<CustomerRow>(`SELECT ${selectCustomer} FROM customers ORDER BY name, id`)
    return { data: result.rows.map(map), total: result.rowCount ?? 0 }
  }
  async findById(id: number): Promise<Customer | null> {
    const result = await this.database.query<CustomerRow>(`SELECT ${selectCustomer} FROM customers WHERE id = $1`, [id])
    return result.rows[0] ? map(result.rows[0]) : null
  }
  async findByName(name: string): Promise<Customer | null> {
    const result = await this.database.query<CustomerRow>(
      `SELECT ${selectCustomer} FROM customers WHERE lower(name) = lower($1)`,
      [name],
    )
    return result.rows[0] ? map(result.rows[0]) : null
  }
  async create(input: { name: string; code?: string }): Promise<Customer> {
    const result = await this.database.query<CustomerRow>(
      `INSERT INTO customers (name, code) VALUES ($1, $2) RETURNING ${selectCustomer}`,
      [input.name, input.code ?? null],
    )
    return map(result.rows[0])
  }
  async update(id: number, input: { name: string; code?: string }): Promise<Customer | null> {
    const result = await this.database.query<CustomerRow>(
      `UPDATE customers SET name = $2, code = $3, updated_at = now() WHERE id = $1 RETURNING ${selectCustomer}`,
      [id, input.name, input.code ?? null],
    )
    return result.rows[0] ? map(result.rows[0]) : null
  }
}
