import type { RequestHandler } from 'express'
import { customerSchema } from '../validators/domain'
import type { CustomerService } from '../services/customer.service'
import { requiredId } from './http'
export class CustomerController {
  constructor(private readonly service: CustomerService) {}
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
      res.status(201).json({ success: true, data: await this.service.create(customerSchema.parse(req.body)) })
    } catch (error) {
      next(error)
    }
  }
  update: RequestHandler = async (req, res, next) => {
    try {
      res.json({ success: true, data: await this.service.update(requiredId(req), customerSchema.parse(req.body)) })
    } catch (error) {
      next(error)
    }
  }
}
