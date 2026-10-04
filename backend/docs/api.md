# API

All responses use `{ "success": true, "data": ... }`; lists additionally include `meta.total`. Errors use `{ "success": false, "error": { "code", "message" } }`.

## Customers

`GET /api/customers`, `GET /api/customers/:id`, `POST /api/customers`, `PUT /api/customers/:id`.

Body for create/update: `{ "name": "PT Example", "code": "EX" }`. Customer names are case-insensitively unique.

## Products

`GET /api/products`, `GET /api/products/:id`, `POST /api/products`, `PUT /api/products/:id`.

Body: `{ "sku": "0114Z-003TM", "name": "0114Z-003TM", "customerId": 1, "initialStock": 3000, "unit": "PCS" }`. `customerId` may be `null`. Product responses include calculated `currentStock`.

## Production orders

`GET /api/production-orders`, `GET /api/production-orders/:id`, `POST /api/production-orders`, `PUT /api/production-orders/:id`.

Optional list query: `customerId`, `productId`, and `search` (PO number, SKU, model, or customer). Body: `{ "poNumber": "PO-001", "customerId": 1, "productId": 1, "wireSteel": "SWCH", "pcsPerKg": 10, "targetQuantity": 1000, "price": 125.5, "scheduleDelivery": "2026-01-05" }`.

`price` and `scheduleDelivery` are optional and default to `null`. Production-order responses also include `totalDelivered`, `remainingQuantity`, `deliveryStatus`, `finishGood`, `doNumbers`, and `amount`. `totalDelivered` sums `OUT` transactions linked by `production_order_id`; `finishGood` is global current stock for the PO product; and `amount` is `targetQuantity * price` when price is present.

## Transactions

`GET /api/transactions?productId=1`, `GET /api/transactions/:id`, `POST /api/transactions`, `PUT /api/transactions/:id`.

Body: `{ "productId": 1, "productionOrderId": 1, "type": "OUT", "quantity": 10, "date": "2026-09-27", "doNumber": "DO-001", "note": "Shipment" }`.

`IN` does not require a PO or DO number. `OUT` requires a PO, rejects a PO associated with another product, and rejects operations that would make stock negative. Create and update execute atomically.
