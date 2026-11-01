import type { ListResult, StockTransaction, TransactionType } from '../types/domain'
import type { Queryable } from './database.types'

type Row = {
  id: string
  product_id: string
  production_order_id: string | null
  type: TransactionType
  quantity: string
  date: Date
  do_number: string | null
  note: string | null
  created_at: Date
  updated_at: Date
}
const select = 'id, product_id, production_order_id, type, quantity, date, do_number, note, created_at, updated_at'
const listSelect =
  't.id, t.product_id, t.production_order_id, t.type, t.quantity, t.date, t.do_number, t.note, t.created_at, t.updated_at'
const map = (row: Row): StockTransaction => ({
  id: Number(row.id),
  productId: Number(row.product_id),
  productionOrderId: row.production_order_id === null ? null : Number(row.production_order_id),
  type: row.type,
  quantity: Number(row.quantity),
  date: row.date.toISOString(),
  doNumber: row.do_number,
  note: row.note,
  createdAt: row.created_at.toISOString(),
  updatedAt: row.updated_at.toISOString(),
})
export class TransactionRepository {
  constructor(private readonly database: Queryable) {}
  async list(filters: TransactionFilters = {}): Promise<ListResult<StockTransaction>> {
    const { where, values } = buildFilters(filters)
    const countResult = await this.database.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM transactions t JOIN products p ON p.id = t.product_id${where}`,
      values,
    )
    const queryValues = [...values]
    const pagination = filters.page !== undefined || filters.limit !== undefined
    let paginationClause = ''
    if (pagination) {
      const limit = filters.limit ?? 10
      const offset = ((filters.page ?? 1) - 1) * limit
      queryValues.push(limit, offset)
      paginationClause = ` LIMIT $${queryValues.length - 1} OFFSET $${queryValues.length}`
    }
    const result = await this.database.query<Row>(
      `SELECT ${listSelect} FROM transactions t JOIN products p ON p.id = t.product_id${where} ORDER BY t.date DESC, t.id DESC${paginationClause}`,
      queryValues,
    )
    return { data: result.rows.map(map), total: Number(countResult.rows[0]?.count ?? 0) }
  }
  async findById(id: number): Promise<StockTransaction | null> {
    const result = await this.database.query<Row>(`SELECT ${select} FROM transactions WHERE id = $1`, [id])
    return result.rows[0] ? map(result.rows[0]) : null
  }
  async create(input: Omit<StockTransaction, 'id' | 'createdAt' | 'updatedAt'>): Promise<StockTransaction> {
    const result = await this.database.query<Row>(
      `INSERT INTO transactions (product_id, production_order_id, type, quantity, date, do_number, note) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ${select}`,
      [input.productId, input.productionOrderId, input.type, input.quantity, input.date, input.doNumber, input.note],
    )
    return map(result.rows[0])
  }
  async update(
    id: number,
    input: Omit<StockTransaction, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<StockTransaction | null> {
    const result = await this.database.query<Row>(
      `UPDATE transactions SET product_id = $2, production_order_id = $3, type = $4, quantity = $5, date = $6, do_number = $7, note = $8, updated_at = now() WHERE id = $1 RETURNING ${select}`,
      [
        id,
        input.productId,
        input.productionOrderId,
        input.type,
        input.quantity,
        input.date,
        input.doNumber,
        input.note,
      ],
    )
    return result.rows[0] ? map(result.rows[0]) : null
  }
  async delete(id: number): Promise<StockTransaction | null> {
    const result = await this.database.query<Row>(`DELETE FROM transactions WHERE id = $1 RETURNING ${select}`, [id])
    return result.rows[0] ? map(result.rows[0]) : null
  }
}

export type TransactionFilters = {
  productId?: number
  date?: string
  search?: string
  page?: number
  limit?: number
}

function buildFilters(filters: TransactionFilters) {
  const clauses: string[] = []
  const values: unknown[] = []
  if (filters.productId !== undefined) {
    values.push(filters.productId)
    clauses.push(`t.product_id = $${values.length}`)
  }
  if (filters.date !== undefined) {
    values.push(filters.date)
    const parameter = `$${values.length}`
    // The transaction form sends a calendar date (YYYY-MM-DD). The API parses
    // that date as UTC midnight and stores it in the timestamptz column, so
    // filter the same UTC calendar day. `created_at` and `updated_at` are
    // record metadata and must not affect this filter.
    clauses.push(
      `(t.date >= (${parameter}::date AT TIME ZONE 'UTC') AND t.date < ((${parameter}::date + 1) AT TIME ZONE 'UTC'))`,
    )
  }
  if (filters.search !== undefined) {
    values.push(`%${filters.search}%`)
    const parameter = `$${values.length}`
    clauses.push(
      `(p.name ILIKE ${parameter} OR p.sku ILIKE ${parameter} OR t.do_number ILIKE ${parameter} OR t.note ILIKE ${parameter})`,
    )
  }
  return { where: clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '', values }
}
