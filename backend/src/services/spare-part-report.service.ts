import type { Queryable } from '../repositories/database.types'
import { SparePartRepository } from '../repositories/spare-part.repository'

export class SparePartReportService {
  constructor(private readonly database: Queryable) {}

  monthly(year: number, specification?: string, search?: string) {
    return new SparePartRepository(this.database).monthlyUsage(year, specification, search)
  }
}
