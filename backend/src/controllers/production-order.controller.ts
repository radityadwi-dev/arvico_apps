import type { RequestHandler } from 'express'
import { AppError } from '../middleware/errorHandler'
import type { ProductionOrderService } from '../services/production-order.service'
import { productionOrderSchema } from '../validators/domain'
import { optionalPositiveInteger, requiredId } from './http'
export class ProductionOrderController {
  constructor(private readonly service: ProductionOrderService) {}
  list: RequestHandler = async (req, res, next) => {
    try {
      const search =
        typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) || undefined : undefined
      const result = await this.service.list({
        customerId: optionalPositiveInteger(req.query.customerId, 'customerId'),
        productId: optionalPositiveInteger(req.query.productId, 'productId'),
        search,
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
  template: RequestHandler = async (req, res, next) => {
    try {
      const customerId = optionalPositiveInteger(req.query.customerId, 'customerId')
      const productId = optionalPositiveInteger(req.query.productId, 'productId')
      if (customerId === undefined || productId === undefined) {
        throw new AppError(400, 'INVALID_QUERY', 'customerId and productId are required')
      }
      res.json({ success: true, data: await this.service.getLatestTemplate(customerId, productId) })
    } catch (error) {
      next(error)
    }
  }
  create: RequestHandler = async (req, res, next) => {
    try {
      res.status(201).json({ success: true, data: await this.service.create(productionOrderSchema.parse(req.body)) })
    } catch (error) {
      next(error)
    }
  }
  update: RequestHandler = async (req, res, next) => {
    try {
      res.json({
        success: true,
        data: await this.service.update(requiredId(req), productionOrderSchema.parse(req.body)),
      })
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
