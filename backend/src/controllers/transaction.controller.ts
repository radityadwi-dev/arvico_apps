import type { RequestHandler } from 'express'
import { AppError } from '../middleware/errorHandler'
import type { TransactionService } from '../services/transaction.service'
import { transactionSchema } from '../validators/domain'
import { optionalIsoDate, optionalPositiveInteger, requiredId } from './http'
export class TransactionController {
  constructor(private readonly service: TransactionService) {}
  list: RequestHandler = async (req, res, next) => {
    try {
      const search =
        typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) || undefined : undefined
      const limit = optionalPositiveInteger(req.query.limit, 'limit')
      if (limit !== undefined && limit > 100)
        throw new AppError(400, 'INVALID_QUERY', 'limit must not be greater than 100')
      const result = await this.service.list({
        productId: optionalPositiveInteger(req.query.productId, 'productId'),
        date: optionalIsoDate(req.query.date, 'date'),
        search,
        page: optionalPositiveInteger(req.query.page, 'page'),
        limit,
      })
      res.json({ success: true, data: result.data, meta: { total: result.total } })
    } catch (error) {
      next(error)
    }
  }
  get: RequestHandler = async (req, res, next) => {
    try {
      res.json({ success: true, data: await this.service.get(requiredId(req)) })
    } catch (error) {
      next(error)
    }
  }
  create: RequestHandler = async (req, res, next) => {
    try {
      res.status(201).json({ success: true, data: await this.service.create(transactionSchema.parse(req.body)) })
    } catch (error) {
      next(error)
    }
  }
  update: RequestHandler = async (req, res, next) => {
    try {
      res.json({ success: true, data: await this.service.update(requiredId(req), transactionSchema.parse(req.body)) })
    } catch (error) {
      next(error)
    }
  }
  delete: RequestHandler = async (req, res, next) => {
    try {
      await this.service.delete(requiredId(req))
      res.status(204).send()
    } catch (error) {
      next(error)
    }
  }
}
