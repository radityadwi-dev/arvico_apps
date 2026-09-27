import express from 'express'
import cors from 'cors'
import type { AppConfig } from './config/env'
import type { DatabasePool } from './config/database'
import { healthRoutes } from './routes/health.routes'
import { apiRoutes } from './routes/api.routes'
import { notFound } from './middleware/notFound'
import { errorHandler } from './middleware/errorHandler'

export interface AppDependencies {
  config: AppConfig
  database: DatabasePool
}

export function createApp({ config, database }: AppDependencies) {
  const app = express()
  app.use(cors({ origin: config.corsOrigins, optionsSuccessStatus: 204 }))
  app.use(express.json({ limit: '1mb' }))
  app.use((req, _res, next) => {
    req.app.locals.config = config
    next()
  })
  app.use((_req, res, next) => {
    res.locals.database = database
    next()
  })
  app.use(healthRoutes())
  app.use('/api', apiRoutes(database))
  app.use(notFound)
  app.use(errorHandler)
  return app
}
