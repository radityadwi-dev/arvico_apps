import type { ListResult, ProductionOrder } from '../types/domain'
import type { TransactionType } from '../types/domain'
import type { Queryable } from './database.types'

type Row = {
  id: string
  po_number: string
  customer_id: string
  customer_name: string
  customer_ids: string[]
  customer_names: string[]
  product_id: string
  sku: string
  product_name: string
  unit: string
  current_stock: string
  wire_steel: string
  pcs_per_kg: string
  target_quantity: string
  price: string | null
  schedule_delivery: Date | null
  total_delivered: string
  remaining_quantity: string
  delivery_status: 'OPEN' | 'DELIVERED' | 'OVER_DELIVERED'
  finish_good: string
  do_numbers: string[]
  amount: string | null
  created_at: Date
  updated_at: Date
  transactions: Array<{
    id: number
    type: TransactionType
    quantity: number
    date: string
    doNumber: string | null
  }>
}
const select = `po.id, po.po_number, po.customer_id, customer_data.customer_name, customer_data.customer_ids, customer_data.customer_names, po.product_id, p.sku, p.name AS product_name, p.unit, ps.current_stock, po.wire_steel, po.pcs_per_kg, po.target_quantity, po.price, po.schedule_delivery, po.created_at, po.updated_at,
  delivery.total_delivered,
  po.target_quantity - delivery.total_delivered AS remaining_quantity,
  CASE
    WHEN delivery.total_delivered > po.target_quantity THEN 'OVER_DELIVERED'
    WHEN delivery.total_delivered = po.target_quantity THEN 'DELIVERED'
    ELSE 'OPEN'
  END AS delivery_status,
  ps.current_stock AS finish_good,
  delivery.do_numbers,
  CASE WHEN po.price IS NULL THEN NULL ELSE po.target_quantity * po.price END AS amount,
  COALESCE((SELECT json_agg(json_build_object('id', t.id, 'type', t.type, 'quantity', t.quantity, 'date', t.date, 'doNumber', t.do_number) ORDER BY t.date, t.id)
    FROM transactions t WHERE t.production_order_id = po.id), '[]'::json) AS transactions
  FROM production_orders po
  JOIN LATERAL (
    SELECT
      array_agg(customer_links.customer_id ORDER BY customer_links.customer_id)::text[] AS customer_ids,
      array_agg(c.name ORDER BY customer_links.customer_id)::text[] AS customer_names,
      string_agg(c.name, ', ' ORDER BY customer_links.customer_id) AS customer_name
    FROM (
      SELECT poc.customer_id
      FROM production_order_customers poc
      WHERE poc.production_order_id = po.id
      UNION
      SELECT po.customer_id
    ) customer_links
    JOIN customers c ON c.id = customer_links.customer_id
  ) customer_data ON true
  JOIN products p ON p.id = po.product_id
  JOIN product_stock ps ON ps.product_id = p.id
  LEFT JOIN LATERAL (
    SELECT
      COALESCE(SUM(t.quantity), 0) AS total_delivered,
      COALESCE(array_agg(DISTINCT t.do_number ORDER BY t.do_number) FILTER (WHERE t.do_number IS NOT NULL), ARRAY[]::text[]) AS do_numbers
    FROM transactions t
    WHERE t.production_order_id = po.id AND t.type = 'OUT'
  ) delivery ON true`
const map = (row: Row): ProductionOrder => ({
  id: Number(row.id),
  poNumber: row.po_number,
  customerId: Number(row.customer_ids[0] ?? row.customer_id),
  customerName: row.customer_name,
  customerIds: row.customer_ids.map(Number),
  customerNames: row.customer_names,
  productId: Number(row.product_id),
  product: {
    id: Number(row.product_id),
    sku: row.sku,
    name: row.product_name,
    unit: row.unit,
    currentStock: Number(row.current_stock),
  },
  wireSteel: row.wire_steel,
  pcsPerKg: Number(row.pcs_per_kg),
  targetQuantity: Number(row.target_quantity),
  price: row.price === null ? null : Number(row.price),
  scheduleDelivery: row.schedule_delivery ? row.schedule_delivery.toISOString().slice(0, 10) : null,
  totalDelivered: Number(row.total_delivered),
  remainingQuantity: Number(row.remaining_quantity),
  deliveryStatus: row.delivery_status,
  finishGood: Number(row.finish_good),
  doNumbers: row.do_numbers ?? [],
  amount: row.amount === null ? null : Number(row.amount),
  createdAt: row.created_at.toISOString(),
  updatedAt: row.updated_at.toISOString(),
  transactions: row.transactions ?? [],
})
export type ProductionOrderFilters = { customerId?: number; productId?: number; search?: string }
export type ProductionOrderTemplate = {
  wireSteel: string
  pcsPerKg: number
  price: number | null
}
export class ProductionOrderRepository {
  constructor(private readonly database: Queryable) {}
  async list(filters: ProductionOrderFilters): Promise<ListResult<ProductionOrder>> {
    const clauses: string[] = []
    const values: unknown[] = []
    if (filters.customerId) {
      values.push(filters.customerId)
      clauses.push(
        `(po.customer_id = $${values.length} OR EXISTS (SELECT 1 FROM production_order_customers poc_filter WHERE poc_filter.production_order_id = po.id AND poc_filter.customer_id = $${values.length}))`,
      )
    }
    if (filters.productId) {
      values.push(filters.productId)
      clauses.push(`po.product_id = $${values.length}`)
    }
    if (filters.search) {
      values.push(`%${filters.search}%`)
      clauses.push(
        `(po.po_number ILIKE $${values.length} OR p.sku ILIKE $${values.length} OR p.name ILIKE $${values.length} OR EXISTS (SELECT 1 FROM production_order_customers poc_search JOIN customers c_search ON c_search.id = poc_search.customer_id WHERE poc_search.production_order_id = po.id AND c_search.name ILIKE $${values.length}))`,
      )
    }
    const result = await this.database.query<Row>(
      `SELECT ${select}${clauses.length ? ` WHERE ${clauses.join(' AND ')}` : ''} ORDER BY po.created_at DESC, po.id DESC`,
      values,
    )
    return { data: result.rows.map(map), total: result.rowCount ?? 0 }
  }
  async findById(id: number): Promise<ProductionOrder | null> {
    const result = await this.database.query<Row>(`SELECT ${select} WHERE po.id = $1`, [id])
    return result.rows[0] ? map(result.rows[0]) : null
  }
  async findProductId(id: number): Promise<number | null> {
    const result = await this.database.query<{ product_id: string }>(
      'SELECT product_id FROM production_orders WHERE id = $1',
      [id],
    )
    return result.rows[0] ? Number(result.rows[0].product_id) : null
  }
  async findLatestTemplate(productId: number, customerId?: number): Promise<ProductionOrderTemplate | null> {
    const specificationResult = await this.database.query<{
      wire_steel: string
      pcs_per_kg: string
    }>(
      `SELECT po.wire_steel, po.pcs_per_kg
       FROM production_orders po
       WHERE po.product_id = $1
       ORDER BY po.created_at DESC, po.id DESC
       LIMIT 1`,
      [productId],
    )
    const specification = specificationResult.rows[0]
    if (!specification) return null

    let price: string | null = null
    if (customerId !== undefined) {
      const priceResult = await this.database.query<{ price: string | null }>(
        `SELECT po.price
         FROM production_orders po
         WHERE po.product_id = $2
           AND (po.customer_id = $1 OR EXISTS (
             SELECT 1
             FROM production_order_customers poc
             WHERE poc.production_order_id = po.id AND poc.customer_id = $1
           ))
         ORDER BY po.created_at DESC, po.id DESC
         LIMIT 1`,
        [customerId, productId],
      )
      price = priceResult.rows[0]?.price ?? null
    }

    return {
      wireSteel: specification.wire_steel,
      pcsPerKg: Number(specification.pcs_per_kg),
      price: price === null ? null : Number(price),
    }
  }
  async create(input: {
    poNumber: string
    customerIds: number[]
    productId: number
    wireSteel: string
    pcsPerKg: number
    targetQuantity: number
    price: number | null
    scheduleDelivery: Date | null
  }): Promise<ProductionOrder> {
    const result = await this.database.query<{ id: string }>(
      `INSERT INTO production_orders (po_number, customer_id, product_id, wire_steel, pcs_per_kg, target_quantity, price, schedule_delivery) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [
        input.poNumber,
        input.customerIds[0],
        input.productId,
        input.wireSteel,
        input.pcsPerKg,
        input.targetQuantity,
        input.price,
        input.scheduleDelivery,
      ],
    )
    const insertedId = result.rows[0]?.id
    if (!insertedId) throw new Error('Production order was inserted but no ID was returned')
    await this.replaceCustomers(Number(insertedId), input.customerIds)
    const order = await this.findById(Number(insertedId))
    if (!order) throw new Error('Production order was inserted but could not be loaded')
    return order
  }
  async update(
    id: number,
    input: {
      poNumber: string
      customerIds: number[]
      productId: number
      wireSteel: string
      pcsPerKg: number
      targetQuantity: number
      price: number | null
      scheduleDelivery: Date | null
    },
  ): Promise<ProductionOrder | null> {
    const result = await this.database.query<Row>(
      `WITH updated AS (UPDATE production_orders SET po_number = $2, customer_id = $3, product_id = $4, wire_steel = $5, pcs_per_kg = $6, target_quantity = $7, price = $8, schedule_delivery = $9, updated_at = now() WHERE id = $1 RETURNING id) SELECT ${select} WHERE po.id = (SELECT id FROM updated)`,
      [
        id,
        input.poNumber,
        input.customerIds[0],
        input.productId,
        input.wireSteel,
        input.pcsPerKg,
        input.targetQuantity,
        input.price,
        input.scheduleDelivery,
      ],
    )
    if (!result.rows[0]) return null
    await this.replaceCustomers(id, input.customerIds)
    const updated = await this.findById(id)
    return updated
  }

  private async replaceCustomers(productionOrderId: number, customerIds: number[]) {
    await this.database.query('DELETE FROM production_order_customers WHERE production_order_id = $1', [
      productionOrderId,
    ])
    await this.database.query(
      `INSERT INTO production_order_customers (production_order_id, customer_id) SELECT $1, unnest($2::bigint[]) ON CONFLICT DO NOTHING`,
      [productionOrderId, customerIds],
    )
  }

  async delete(id: number): Promise<'not_found' | 'has_transactions' | 'deleted'> {
    const order = await this.database.query<{ id: string }>('SELECT id FROM production_orders WHERE id = $1', [id])
    if (!order.rows[0]) return 'not_found'

    const transactions = await this.database.query<{ id: string }>(
      'SELECT id FROM transactions WHERE production_order_id = $1 LIMIT 1',
      [id],
    )
    if (transactions.rows[0]) return 'has_transactions'

    try {
      const result = await this.database.query('DELETE FROM production_orders WHERE id = $1', [id])
      return result.rowCount === 1 ? 'deleted' : 'not_found'
    } catch (error) {
      // Keep the safety rule intact if a transaction is linked concurrently.
      if (isForeignKeyViolation(error)) return 'has_transactions'
      throw error
    }
  }
}

function isForeignKeyViolation(error: unknown): error is { code: string } {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code: string }).code === '23503'
}
