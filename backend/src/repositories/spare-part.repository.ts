import type { Queryable } from './database.types'
import type { ListResult } from '../types/domain'
import type { MonthlySparePartUsage, SparePart, SparePartMovement } from '../types/spare-part'

type SparePartRow = {
  id: string
  name: string
  specification: string
  unit: string
  min_stock: string
  current_stock: string
  created_at: Date
  updated_at: Date
}
type MovementRow = {
  id: string
  spare_part_id: string
  movement_type: 'IN' | 'OUT' | 'ADJUSTMENT'
  quantity: string
  adjustment_direction: 'INCREASE' | 'DECREASE' | null
  transaction_date: Date
  notes: string | null
  created_by: string
  created_by_email: string | null
  spare_part_name: string
  specification: string
  unit: string
  created_at: Date
}

const partSelect = `sp.id, sp.name, sp.specification, sp.unit, sp.min_stock,
  COALESCE(sb.current_stock, 0) AS current_stock, sp.created_at, sp.updated_at`
const movementSelect = `m.id, m.spare_part_id, m.movement_type, m.quantity,
  m.adjustment_direction, m.transaction_date, m.notes, m.created_by,
  sp.name AS spare_part_name, sp.specification, sp.unit, owner.email AS created_by_email, m.created_at`

function mapPart(row: SparePartRow): SparePart {
  return {
    id: Number(row.id),
    name: row.name,
    specification: row.specification,
    unit: row.unit,
    minStock: Number(row.min_stock),
    currentStock: Number(row.current_stock),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  }
}

function mapMovement(row: MovementRow): SparePartMovement {
  return {
    id: Number(row.id),
    sparePartId: Number(row.spare_part_id),
    movementType: row.movement_type,
    quantity: Number(row.quantity),
    adjustmentDirection: row.adjustment_direction,
    transactionDate: row.transaction_date.toISOString(),
    notes: row.notes,
    createdBy: Number(row.created_by),
    createdByEmail: row.created_by_email,
    sparePartName: row.spare_part_name,
    specification: row.specification,
    unit: row.unit,
    createdAt: row.created_at.toISOString(),
  }
}

export class SparePartRepository {
  constructor(private readonly database: Queryable) {}

  async list(search?: string, specification?: string): Promise<ListResult<SparePart>> {
    const values: unknown[] = []
    const clauses: string[] = []
    if (search) {
      values.push(`%${search}%`)
      clauses.push(`(sp.name ILIKE $${values.length} OR sp.specification ILIKE $${values.length})`)
    }
    if (specification) {
      values.push(specification)
      clauses.push(`sp.specification = $${values.length}`)
    }
    const where = clauses.length ? ` WHERE ${clauses.join(' AND ')}` : ''
    const result = await this.database.query<SparePartRow>(
      `SELECT ${partSelect} FROM spare_parts sp LEFT JOIN spare_part_balances sb ON sb.spare_part_id = sp.id${where} ORDER BY sp.name, sp.specification, sp.id`,
      values,
    )
    return { data: result.rows.map(mapPart), total: result.rowCount ?? 0 }
  }

  async findById(id: number): Promise<SparePart | null> {
    const result = await this.database.query<SparePartRow>(
      `SELECT ${partSelect} FROM spare_parts sp LEFT JOIN spare_part_balances sb ON sb.spare_part_id = sp.id WHERE sp.id = $1`,
      [id],
    )
    return result.rows[0] ? mapPart(result.rows[0]) : null
  }

  async create(input: { name: string; specification: string; unit: string; minStock: number }): Promise<SparePart> {
    const result = await this.database.query<SparePartRow>(
      `WITH inserted AS (
        INSERT INTO spare_parts (name, specification, unit, min_stock)
        VALUES ($1, $2, $3, $4)
        RETURNING id, name, specification, unit, min_stock, created_at, updated_at
      )
      INSERT INTO spare_part_balances (spare_part_id) SELECT id FROM inserted
      RETURNING spare_part_id`,
      [input.name, input.specification, input.unit, input.minStock],
    )
    const id = result.rows[0] as unknown as { spare_part_id: string } | undefined
    if (!id) throw new Error('Spare part was inserted but no balance was returned')
    const created = await this.findById(Number(id.spare_part_id))
    if (!created) throw new Error('Spare part was inserted but could not be loaded')
    return created
  }

  async update(id: number, input: { name: string; specification: string; unit: string; minStock: number }) {
    const result = await this.database.query<SparePartRow>(
      `UPDATE spare_parts SET name = $2, specification = $3, unit = $4, min_stock = $5, updated_at = now()
       WHERE id = $1
       RETURNING id, name, specification, unit, min_stock, created_at, updated_at,
         COALESCE((SELECT current_stock FROM spare_part_balances WHERE spare_part_id = id), 0) AS current_stock`,
      [id, input.name, input.specification, input.unit, input.minStock],
    )
    return result.rows[0] ? mapPart(result.rows[0]) : null
  }

  async lockBalance(id: number): Promise<number | null> {
    const result = await this.database.query<{ current_stock: string }>(
      'SELECT current_stock FROM spare_part_balances WHERE spare_part_id = $1 FOR UPDATE',
      [id],
    )
    return result.rows[0] ? Number(result.rows[0].current_stock) : null
  }

  async updateBalance(id: number, currentStock: number) {
    await this.database.query(
      'UPDATE spare_part_balances SET current_stock = $2, updated_at = now() WHERE spare_part_id = $1',
      [id, currentStock],
    )
  }

  async createMovement(input: {
    sparePartId: number
    movementType: 'IN' | 'OUT' | 'ADJUSTMENT'
    quantity: number
    adjustmentDirection: 'INCREASE' | 'DECREASE' | null
    transactionDate: Date
    notes: string | null
    createdBy: number
  }): Promise<SparePartMovement> {
    const result = await this.database.query<{ id: string }>(
      `INSERT INTO spare_part_movements
        (spare_part_id, movement_type, quantity, adjustment_direction, transaction_date, notes, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [
        input.sparePartId,
        input.movementType,
        input.quantity,
        input.adjustmentDirection,
        input.transactionDate,
        input.notes,
        input.createdBy,
      ],
    )
    const movement = await this.findMovementById(Number(result.rows[0].id))
    if (!movement) throw new Error('Spare part movement was inserted but could not be loaded')
    return movement
  }

  async findMovementById(id: number): Promise<SparePartMovement | null> {
    const result = await this.database.query<MovementRow>(
      `SELECT ${movementSelect}
       FROM spare_part_movements m
       JOIN spare_parts sp ON sp.id = m.spare_part_id
       JOIN owner_account owner ON owner.id = m.created_by
       WHERE m.id = $1`,
      [id],
    )
    return result.rows[0] ? mapMovement(result.rows[0]) : null
  }

  async listMovements(filters: {
    sparePartId?: number
    search?: string
    movementType?: 'IN' | 'OUT' | 'ADJUSTMENT'
    from?: string
    to?: string
    page: number
    limit: number
  }) {
    const values: unknown[] = []
    const clauses: string[] = []
    if (filters.sparePartId !== undefined) {
      values.push(filters.sparePartId)
      clauses.push(`m.spare_part_id = $${values.length}`)
    }
    if (filters.search) {
      values.push(`%${filters.search}%`)
      clauses.push(`(sp.name ILIKE $${values.length} OR sp.specification ILIKE $${values.length})`)
    }
    if (filters.movementType) {
      values.push(filters.movementType)
      clauses.push(`m.movement_type = $${values.length}`)
    }
    if (filters.from) {
      values.push(filters.from)
      clauses.push(`m.transaction_date >= ($${values.length}::date AT TIME ZONE 'Asia/Jakarta')`)
    }
    if (filters.to) {
      values.push(filters.to)
      clauses.push(`m.transaction_date < (($${values.length}::date + 1) AT TIME ZONE 'Asia/Jakarta')`)
    }
    const where = clauses.length ? ` WHERE ${clauses.join(' AND ')}` : ''
    const count = await this.database.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM spare_part_movements m
       JOIN spare_parts sp ON sp.id = m.spare_part_id${where}`,
      values,
    )
    const queryValues = [...values, filters.limit, (filters.page - 1) * filters.limit]
    const result = await this.database.query<MovementRow>(
      `SELECT ${movementSelect}
       FROM spare_part_movements m
       JOIN spare_parts sp ON sp.id = m.spare_part_id
       JOIN owner_account owner ON owner.id = m.created_by${where}
       ORDER BY m.transaction_date DESC, m.id DESC LIMIT $${queryValues.length - 1} OFFSET $${queryValues.length}`,
      queryValues,
    )
    const total = Number(count.rows[0]?.count ?? 0)
    return {
      data: result.rows.map(mapMovement),
      total,
      page: filters.page,
      limit: filters.limit,
      totalPages: total === 0 ? 0 : Math.ceil(total / filters.limit),
    }
  }

  async monthlyUsage(year: number, specification?: string, search?: string): Promise<MonthlySparePartUsage[]> {
    const values: unknown[] = [year]
    const clauses: string[] = []
    if (specification) {
      values.push(specification)
      clauses.push(`sp.specification = $${values.length}`)
    }
    if (search) {
      values.push(`%${search}%`)
      clauses.push(`(sp.name ILIKE $${values.length} OR sp.specification ILIKE $${values.length})`)
    }
    const where = clauses.length ? ` AND ${clauses.join(' AND ')}` : ''
    const result = await this.database.query<{
      spare_part_id: string
      name: string
      specification: string
      unit: string
      january: string
      february: string
      march: string
      april: string
      may: string
      june: string
      july: string
      august: string
      september: string
      october: string
      november: string
      december: string
      total_usage: string
      total_out_transactions: string
    }>(
      `SELECT sp.id AS spare_part_id, sp.name, sp.specification, sp.unit,
        COALESCE(SUM(m.quantity) FILTER (WHERE EXTRACT(MONTH FROM m.transaction_date AT TIME ZONE 'Asia/Jakarta') = 1), 0) AS january,
        COALESCE(SUM(m.quantity) FILTER (WHERE EXTRACT(MONTH FROM m.transaction_date AT TIME ZONE 'Asia/Jakarta') = 2), 0) AS february,
        COALESCE(SUM(m.quantity) FILTER (WHERE EXTRACT(MONTH FROM m.transaction_date AT TIME ZONE 'Asia/Jakarta') = 3), 0) AS march,
        COALESCE(SUM(m.quantity) FILTER (WHERE EXTRACT(MONTH FROM m.transaction_date AT TIME ZONE 'Asia/Jakarta') = 4), 0) AS april,
        COALESCE(SUM(m.quantity) FILTER (WHERE EXTRACT(MONTH FROM m.transaction_date AT TIME ZONE 'Asia/Jakarta') = 5), 0) AS may,
        COALESCE(SUM(m.quantity) FILTER (WHERE EXTRACT(MONTH FROM m.transaction_date AT TIME ZONE 'Asia/Jakarta') = 6), 0) AS june,
        COALESCE(SUM(m.quantity) FILTER (WHERE EXTRACT(MONTH FROM m.transaction_date AT TIME ZONE 'Asia/Jakarta') = 7), 0) AS july,
        COALESCE(SUM(m.quantity) FILTER (WHERE EXTRACT(MONTH FROM m.transaction_date AT TIME ZONE 'Asia/Jakarta') = 8), 0) AS august,
        COALESCE(SUM(m.quantity) FILTER (WHERE EXTRACT(MONTH FROM m.transaction_date AT TIME ZONE 'Asia/Jakarta') = 9), 0) AS september,
        COALESCE(SUM(m.quantity) FILTER (WHERE EXTRACT(MONTH FROM m.transaction_date AT TIME ZONE 'Asia/Jakarta') = 10), 0) AS october,
        COALESCE(SUM(m.quantity) FILTER (WHERE EXTRACT(MONTH FROM m.transaction_date AT TIME ZONE 'Asia/Jakarta') = 11), 0) AS november,
        COALESCE(SUM(m.quantity) FILTER (WHERE EXTRACT(MONTH FROM m.transaction_date AT TIME ZONE 'Asia/Jakarta') = 12), 0) AS december,
        COALESCE(SUM(m.quantity), 0) AS total_usage,
        COUNT(m.id)::text AS total_out_transactions
       FROM spare_parts sp
       LEFT JOIN spare_part_movements m
         ON m.spare_part_id = sp.id
        AND m.movement_type = 'OUT'
        AND m.transaction_date >= (make_date($1, 1, 1)::timestamp AT TIME ZONE 'Asia/Jakarta')
        AND m.transaction_date < (make_date($1 + 1, 1, 1)::timestamp AT TIME ZONE 'Asia/Jakarta')
       WHERE TRUE${where}
       GROUP BY sp.id, sp.name, sp.specification, sp.unit
       ORDER BY sp.name, sp.specification, sp.id`,
      values,
    )
    return result.rows.map((row) => ({
      sparePartId: Number(row.spare_part_id),
      name: row.name,
      specification: row.specification,
      unit: row.unit,
      january: Number(row.january),
      february: Number(row.february),
      march: Number(row.march),
      april: Number(row.april),
      may: Number(row.may),
      june: Number(row.june),
      july: Number(row.july),
      august: Number(row.august),
      september: Number(row.september),
      october: Number(row.october),
      november: Number(row.november),
      december: Number(row.december),
      totalUsage: Number(row.total_usage),
      averageUsage: Number(row.total_usage) / 12,
      totalOutTransactions: Number(row.total_out_transactions),
    }))
  }
}
