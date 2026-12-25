import type { Pool } from 'pg'
import { AppError } from '../middleware/errorHandler'
import { SparePartRepository } from '../repositories/spare-part.repository'
import type { SparePartMovement } from '../types/spare-part'

type MovementInput = {
  sparePartId: number
  quantity: number
  transactionDate: Date
  notes: string | null
}

export class SparePartMovementService {
  constructor(private readonly database: Pool) {}

  async createIn(input: MovementInput, createdBy: number): Promise<SparePartMovement> {
    return this.create({ ...input, movementType: 'IN', adjustmentDirection: null, createdBy })
  }

  async createOut(input: MovementInput, createdBy: number): Promise<SparePartMovement> {
    return this.create({ ...input, movementType: 'OUT', adjustmentDirection: null, createdBy })
  }

  async createAdjustment(
    input: MovementInput & { direction: 'INCREASE' | 'DECREASE' },
    createdBy: number,
  ): Promise<SparePartMovement> {
    return this.create({ ...input, movementType: 'ADJUSTMENT', adjustmentDirection: input.direction, createdBy })
  }

  async list(filters: {
    sparePartId?: number
    search?: string
    movementType?: 'IN' | 'OUT' | 'ADJUSTMENT'
    from?: string
    to?: string
    page: number
    limit: number
  }) {
    return new SparePartRepository(this.database).listMovements(filters)
  }

  private async create(input: {
    sparePartId: number
    quantity: number
    transactionDate: Date
    notes: string | null
    movementType: 'IN' | 'OUT' | 'ADJUSTMENT'
    adjustmentDirection: 'INCREASE' | 'DECREASE' | null
    createdBy: number
  }) {
    const client = await this.database.connect()
    try {
      await client.query('BEGIN')
      const repository = new SparePartRepository(client)
      const currentStock = await repository.lockBalance(input.sparePartId)
      if (currentStock === null) {
        throw new AppError(404, 'SPARE_PART_NOT_FOUND', 'Spare part was not found')
      }
      const delta = input.movementType === 'IN' || input.adjustmentDirection === 'INCREASE'
        ? input.quantity
        : -input.quantity
      const resultingStock = currentStock + delta
      if (resultingStock < 0) {
        throw new AppError(409, 'INSUFFICIENT_SPARE_PART_STOCK', 'Movement would result in negative stock')
      }
      const movement = await repository.createMovement(input)
      await repository.updateBalance(input.sparePartId, resultingStock)
      await client.query('COMMIT')
      return movement
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }
}
