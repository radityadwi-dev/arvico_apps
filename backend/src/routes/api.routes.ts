import { Router } from 'express'
import type { DatabasePool } from '../config/database'
import { CustomerController } from '../controllers/customer.controller'
import { ProductController } from '../controllers/product.controller'
import { ProductionOrderController } from '../controllers/production-order.controller'
import { TransactionController } from '../controllers/transaction.controller'
import { createServices } from '../services/services'
import { requireAuth, requireCsrfForMutation } from '../auth/auth.middleware'

export function apiRoutes(database: DatabasePool) {
  const services = createServices(database)
  const customers = new CustomerController(services.customers)
  const products = new ProductController(services.products)
  const productionOrders = new ProductionOrderController(services.productionOrders)
  const transactions = new TransactionController(services.transactions)
  const router = Router()
  router.use(requireAuth(database), requireCsrfForMutation)
  router.get('/customers', customers.list)
  router.get('/customers/:id', customers.get)
  router.post('/customers', customers.create)
  router.put('/customers/:id', customers.update)
  router.get('/products', products.list)
  router.get('/products/:id', products.get)
  router.post('/products', products.create)
  router.put('/products/:id', products.update)
  router.delete('/products/:id', products.delete)
  router.get('/production-orders', productionOrders.list)
  router.get('/production-orders/template', productionOrders.template)
  router.get('/production-orders/:id', productionOrders.get)
  router.post('/production-orders', productionOrders.create)
  router.put('/production-orders/:id', productionOrders.update)
  router.delete('/production-orders/:id', productionOrders.delete)
  router.get('/transactions', transactions.list)
  router.get('/transactions/:id', transactions.get)
  router.post('/transactions', transactions.create)
  router.put('/transactions/:id', transactions.update)
  router.delete('/transactions/:id', transactions.delete)
  return router
}
