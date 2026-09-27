import type { DatabasePool } from '../config/database'

declare global {
  namespace Express {
    interface Locals {
      database: DatabasePool
    }
  }
}

export {}
