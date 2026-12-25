import type { RequestHandler } from 'express'
import type { SparePartReportService } from '../services/spare-part-report.service'
import { sparePartReportQuerySchema } from '../validators/spare-part'

export class SparePartReportController {
  constructor(private readonly service: SparePartReportService) {}

  monthly: RequestHandler = async (req, res, next) => {
    try {
      const query = sparePartReportQuerySchema.parse(req.query)
      res.json({
        success: true,
        data: await this.service.monthly(query.year, query.specification, query.search),
      })
    } catch (error) {
      next(error)
    }
  }
}
