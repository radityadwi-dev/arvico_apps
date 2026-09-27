CREATE TABLE customers (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  code text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX customers_name_idx ON customers (name);

CREATE TABLE products (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sku text NOT NULL UNIQUE,
  name text NOT NULL,
  customer_id bigint REFERENCES customers (id) ON DELETE SET NULL,
  initial_stock numeric(14, 3) NOT NULL DEFAULT 0 CHECK (initial_stock >= 0),
  unit text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX products_sku_idx ON products (sku);

CREATE TABLE production_orders (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  po_number text NOT NULL UNIQUE,
  customer_id bigint NOT NULL REFERENCES customers (id) ON DELETE RESTRICT,
  product_id bigint NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
  wire_steel text NOT NULL,
  pcs_per_kg numeric(14, 3) NOT NULL CHECK (pcs_per_kg > 0),
  target_quantity numeric(14, 3) NOT NULL DEFAULT 0 CHECK (target_quantity >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX production_orders_customer_idx ON production_orders (customer_id);
CREATE INDEX production_orders_product_idx ON production_orders (product_id);
CREATE INDEX production_orders_po_number_idx ON production_orders (po_number);

CREATE TABLE transactions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id bigint NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
  production_order_id bigint REFERENCES production_orders (id) ON DELETE RESTRICT,
  type text NOT NULL CHECK (type IN ('IN', 'OUT')),
  quantity numeric(14, 3) NOT NULL CHECK (quantity > 0),
  date timestamptz NOT NULL,
  do_number text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX transactions_product_idx ON transactions (product_id);
CREATE INDEX transactions_production_order_idx ON transactions (production_order_id);
CREATE INDEX transactions_date_idx ON transactions (date);
CREATE INDEX transactions_type_idx ON transactions (type);

CREATE VIEW product_stock AS
SELECT p.id AS product_id, p.initial_stock + COALESCE(SUM(CASE WHEN t.type = 'IN' THEN t.quantity ELSE -t.quantity END), 0) AS current_stock
FROM products p LEFT JOIN transactions t ON t.product_id = p.id GROUP BY p.id;

-- migrate:down
DROP VIEW IF EXISTS product_stock;
DROP TABLE IF EXISTS transactions;
DROP TABLE IF EXISTS production_orders;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS customers;
