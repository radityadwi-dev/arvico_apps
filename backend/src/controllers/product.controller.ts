import type { RequestHandler } from 'express'
import type { ProductService } from '../services/product.service'
import { productSchema } from '../validators/domain'
import { requiredId } from './http'
export class ProductController {
  constructor(private readonly service: ProductService) {}
  list: RequestHandler = async (_req, res, next) => {
    try {
      const result = await this.service.list()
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
      res.status(201).json({ success: true, data: await this.service.create(productSchema.parse(req.body)) })
    } catch (error) {
      next(error)
    }
  }
  update: RequestHandler = async (req, res, next) => {
    try {
      res.json({ success: true, data: await this.service.update(requiredId(req), productSchema.parse(req.body)) })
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
