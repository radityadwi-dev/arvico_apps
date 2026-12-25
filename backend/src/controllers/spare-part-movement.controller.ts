import type { RequestHandler } from 'express'
import { AppError } from '../middleware/errorHandler'
import type { SparePartMovementService } from '../services/spare-part-movement.service'
import { requiredId } from './http'
import { sparePartAdjustmentSchema, sparePartMovementListQuerySchema, sparePartMovementSchema } from '../validators/spare-part'

export class SparePartMovementController {
  constructor(private readonly service: SparePartMovementService) {}

  list: RequestHandler = async (req, res, next) => {
    try {
      const query = sparePartMovementListQuerySchema.parse(req.query)
      const result = await this.service.list(query)
      res.json({
        success: true,
        data: result.data,
        meta: { page: result.page, limit: result.limit, total: result.total, totalPages: result.totalPages },
      })
    } catch (error) {
      next(error)
    }
  }

  createIn: RequestHandler = async (req, res, next) => {
    try {
      if (!req.authSession) throw new AppError(401, 'UNAUTHENTICATED', 'Authentication is required')
      res
        .status(201)
        .json({ success: true, data: await this.service.createIn(sparePartMovementSchema.parse(req.body), req.authSession.ownerId) })
    } catch (error) {
      next(error)
    }
  }

  createOut: RequestHandler = async (req, res, next) => {
    try {
      if (!req.authSession) throw new AppError(401, 'UNAUTHENTICATED', 'Authentication is required')
      res
        .status(201)
        .json({ success: true, data: await this.service.createOut(sparePartMovementSchema.parse(req.body), req.authSession.ownerId) })
    } catch (error) {
      next(error)
    }
  }

  createAdjustment: RequestHandler = async (req, res, next) => {
    try {
      if (!req.authSession) throw new AppError(401, 'UNAUTHENTICATED', 'Authentication is required')
      res
        .status(201)
        .json({
          success: true,
          data: await this.service.createAdjustment(sparePartAdjustmentSchema.parse(req.body), req.authSession.ownerId),
        })
    } catch (error) {
      next(error)
    }
  }

  listForPart: RequestHandler = async (req, res, next) => {
    try {
      const query = sparePartMovementListQuerySchema.parse({ ...req.query, sparePartId: requiredId(req) })
      const result = await this.service.list(query)
      res.json({
        success: true,
        data: result.data,
        meta: { page: result.page, limit: result.limit, total: result.total, totalPages: result.totalPages },
      })
    } catch (error) {
      next(error)
    }
  }
}

export function invalidMovementPath(): RequestHandler {
  return (_req, _res, next) => next(new AppError(404, 'NOT_FOUND', 'Movement route was not found'))
}
