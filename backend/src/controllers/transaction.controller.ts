import type { RequestHandler } from 'express'
import type { TransactionService } from '../services/transaction.service'
import { transactionSchema } from '../validators/domain'
import { optionalPositiveInteger, requiredId } from './http'
export class TransactionController {
  constructor(private readonly service: TransactionService) {}
  list: RequestHandler = async (req, res, next) => {
    try {
      const result = await this.service.list(optionalPositiveInteger(req.query.productId, 'productId'))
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
