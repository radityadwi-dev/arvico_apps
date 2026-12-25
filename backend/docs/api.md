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

## Spare Part Inventory

Spare Part memakai master yang terpisah dari `products` Screw. Semua endpoint berada di balik authentication dan CSRF middleware existing.

Master:

- `GET /api/spare-parts?search=bearing&specification=6204-2RS`
- `GET /api/spare-parts/:id`
- `POST /api/spare-parts`
- `PATCH /api/spare-parts/:id`
- `GET /api/spare-parts/stock`
- `GET /api/spare-parts/:id/stock`

Create/update body: `{ "name": "Bearing", "specification": "6204-2RS", "unit": "PCS", "minStock": 2 }`. Nama tidak unique; specification dapat membedakan item.

Movements:

- `GET /api/spare-parts/movements?sparePartId=1&search=bearing&movementType=OUT&from=2026-01-01&to=2026-12-31&page=1&limit=50`
- `GET /api/spare-parts/:id/movements`
- `POST /api/spare-parts/movements/in`
- `POST /api/spare-parts/movements/out`
- `POST /api/spare-parts/movements/adjustment`

IN/OUT body: `{ "sparePartId": 1, "quantity": 10, "transactionDate": "2026-01-05", "notes": "Receipt" }`.

Adjustment body: `{ "sparePartId": 1, "quantity": 2, "direction": "INCREASE", "transactionDate": "2026-01-05", "notes": "Count correction" }`. `direction` adalah `INCREASE` atau `DECREASE`, dan alasan pada `notes` wajib diisi. Movement rows immutable melalui API; koreksi masa depan sebaiknya dibuat sebagai movement reversal baru.

Movement history mendukung `search` (nama/specification), `movementType`, `sparePartId`, `from`, `to`, `page`, dan `limit` (maksimum 100). Response history menyertakan nama, specification, unit, created-by email, serta `meta.page`, `meta.limit`, `meta.total`, dan `meta.totalPages`. Hasil diurutkan `transaction_date DESC, id DESC`.

Monthly report:

- `GET /api/spare-parts/reports/monthly?year=2026&specification=6204-2RS&search=bearing`

Report hanya menjumlahkan movement `OUT` pada `transaction_date` tahun yang diminta, dengan timezone `Asia/Jakarta`. Response memiliki `january` sampai `december`, `totalUsage`, `averageUsage` (`totalUsage / 12`), dan `totalOutTransactions` (jumlah row OUT, bukan quantity). Bulan tanpa pemakaian bernilai numerik `0`.
