import type { ListResult, Product } from '../types/domain'
import type { Queryable } from './database.types'

type ProductRow = {
  id: string
  sku: string
  name: string
  spec: string
  customer_id: string | null
  initial_stock: string
  current_stock: string
  unit: string
  created_at: Date
  updated_at: Date
}
const selectProduct = `p.id, p.sku, p.name, p.spec, p.customer_id, p.initial_stock, ps.current_stock, p.unit, p.created_at, p.updated_at FROM products p JOIN product_stock ps ON ps.product_id = p.id`
const map = (row: ProductRow): Product => ({
  id: Number(row.id),
  sku: row.sku,
  name: row.name,
  spec: row.spec,
  customerId: row.customer_id === null ? null : Number(row.customer_id),
  initialStock: Number(row.initial_stock),
  currentStock: Number(row.current_stock),
  unit: row.unit,
  createdAt: row.created_at.toISOString(),
  updatedAt: row.updated_at.toISOString(),
})

export class ProductRepository {
  constructor(private readonly database: Queryable) {}
  async list(): Promise<ListResult<Product>> {
    const result = await this.database.query<ProductRow>(`SELECT ${selectProduct} ORDER BY p.sku`)
    return { data: result.rows.map(map), total: result.rowCount ?? 0 }
  }
  async findById(id: number): Promise<Product | null> {
    const result = await this.database.query<ProductRow>(`SELECT ${selectProduct} WHERE p.id = $1`, [id])
    return result.rows[0] ? map(result.rows[0]) : null
  }
  async create(input: {
    sku: string
    name: string
    spec: string
    customerId?: number | null
    initialStock: number
    unit: string
  }): Promise<Product> {
    const result = await this.database.query<ProductRow>(
      `WITH inserted AS (INSERT INTO products (sku, name, spec, customer_id, initial_stock, unit) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id) SELECT ${selectProduct} WHERE p.id = (SELECT id FROM inserted)`,
      [input.sku, input.name, input.spec, input.customerId ?? null, input.initialStock, input.unit],
    )
    return map(result.rows[0])
  }
  async update(
    id: number,
    input: { sku: string; name: string; spec: string; customerId?: number | null; initialStock: number; unit: string },
  ): Promise<Product | null> {
    const result = await this.database.query<ProductRow>(
      `WITH updated AS (UPDATE products SET sku = $2, name = $3, spec = $4, customer_id = $5, initial_stock = $6, unit = $7, updated_at = now() WHERE id = $1 RETURNING id) SELECT ${selectProduct} WHERE p.id = (SELECT id FROM updated)`,
      [id, input.sku, input.name, input.spec, input.customerId ?? null, input.initialStock, input.unit],
    )
    return result.rows[0] ? map(result.rows[0]) : null
  }
  async delete(id: number): Promise<'deleted' | 'not_found' | 'has_dependencies'> {
    const product = await this.database.query<{ id: string }>('SELECT id FROM products WHERE id = $1 FOR UPDATE', [id])
    if (!product.rows[0]) return 'not_found'
    const dependencies = await this.database.query<{ count: string }>(
      `SELECT (
        (SELECT COUNT(*) FROM transactions WHERE product_id = $1) +
        (SELECT COUNT(*) FROM production_orders WHERE product_id = $1)
      )::text AS count`,
      [id],
    )
    if (Number(dependencies.rows[0]?.count ?? 0) > 0) return 'has_dependencies'
    await this.database.query('DELETE FROM products WHERE id = $1', [id])
    return 'deleted'
  }
  async lockAndGetStock(id: number): Promise<number | null> {
    const locked = await this.database.query<{ id: string }>('SELECT id FROM products WHERE id = $1 FOR UPDATE', [id])
    if (!locked.rows[0]) return null
    const result = await this.database.query<{ current_stock: string }>(
      'SELECT current_stock FROM product_stock WHERE product_id = $1',
      [id],
    )
    return result.rows[0] ? Number(result.rows[0].current_stock) : null
  }
}
