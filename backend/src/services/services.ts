import type { Pool } from 'pg'
import { CustomerRepository } from '../repositories/customer.repository'
import { ProductRepository } from '../repositories/product.repository'
import { ProductionOrderRepository } from '../repositories/production-order.repository'
import { TransactionRepository } from '../repositories/transaction.repository'
import { CustomerService } from './customer.service'
import { ProductService } from './product.service'
import { ProductionOrderService } from './production-order.service'
import { TransactionService } from './transaction.service'
import { SparePartRepository } from '../repositories/spare-part.repository'
import { SparePartService } from './spare-part.service'
import { SparePartMovementService } from './spare-part-movement.service'
import { SparePartReportService } from './spare-part-report.service'

export function createServices(database: Pool) {
  const customers = new CustomerRepository(database)
  const products = new ProductRepository(database)
  const orders = new ProductionOrderRepository(database)
  const transactions = new TransactionRepository(database)
  const spareParts = new SparePartRepository(database)
  return {
    customers: new CustomerService(customers),
    products: new ProductService(database, products, customers),
    productionOrders: new ProductionOrderService(database, orders, customers, products),
    transactions: new TransactionService(database, products, orders, transactions),
    spareParts: new SparePartService(database, spareParts),
    sparePartMovements: new SparePartMovementService(database),
    sparePartReports: new SparePartReportService(database),
  }
}
export type Services = ReturnType<typeof createServices>
