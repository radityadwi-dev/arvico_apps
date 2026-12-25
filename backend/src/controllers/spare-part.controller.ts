import type { RequestHandler } from 'express'
import type { SparePartService } from '../services/spare-part.service'
import { sparePartSchema } from '../validators/spare-part'
import { requiredId } from './http'

export class SparePartController {
  constructor(private readonly service: SparePartService) {}

  list: RequestHandler = async (req, res, next) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) || undefined : undefined
      const specification =
        typeof req.query.specification === 'string' ? req.query.specification.trim() || undefined : undefined
      const result = await this.service.list(search, specification)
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
      res.status(201).json({ success: true, data: await this.service.create(sparePartSchema.parse(req.body)) })
    } catch (error) {
      next(error)
    }
  }

  update: RequestHandler = async (req, res, next) => {
    try {
      res.json({ success: true, data: await this.service.update(requiredId(req), sparePartSchema.parse(req.body)) })
    } catch (error) {
      next(error)
    }
  }

  stock: RequestHandler = async (req, res, next) => {
    try {
      res.json({ success: true, data: await this.service.getStock(requiredId(req)) })
    } catch (error) {
      next(error)
    }
  }
}
