import type { Pool } from 'pg'
import { AppError } from '../middleware/errorHandler'
import { SparePartRepository } from '../repositories/spare-part.repository'
import type { SparePart } from '../types/spare-part'

export type SparePartInput = {
  name: string
  specification: string
  unit: string
  minStock: number
}

export class SparePartService {
  constructor(private readonly database: Pool, private readonly repository: SparePartRepository) {}

  list(search?: string, specification?: string) {
    return this.repository.list(search, specification)
  }

  async get(id: number) {
    const part = await this.repository.findById(id)
    if (!part) throw new AppError(404, 'SPARE_PART_NOT_FOUND', 'Spare part was not found')
    return part
  }

  create(input: SparePartInput) {
    return this.repository.create(input)
  }

  async update(id: number, input: SparePartInput): Promise<SparePart> {
    await this.get(id)
    const updated = await this.repository.update(id, input)
    if (!updated) throw new AppError(404, 'SPARE_PART_NOT_FOUND', 'Spare part was not found')
    return updated
  }

  async listStock(search?: string, specification?: string) {
    return this.repository.list(search, specification)
  }

  async getStock(id: number) {
    const part = await this.get(id)
    return {
      sparePartId: part.id,
      currentStock: part.currentStock,
      unit: part.unit,
      minStock: part.minStock,
      isLowStock: part.currentStock <= part.minStock,
    }
  }
}
