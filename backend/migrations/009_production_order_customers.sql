CREATE TABLE production_order_customers (
  production_order_id bigint NOT NULL REFERENCES production_orders (id) ON DELETE CASCADE,
  customer_id bigint NOT NULL REFERENCES customers (id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (production_order_id, customer_id)
);

INSERT INTO production_order_customers (production_order_id, customer_id)
SELECT id, customer_id FROM production_orders
ON CONFLICT DO NOTHING;

CREATE INDEX production_order_customers_customer_idx ON production_order_customers (customer_id);

-- migrate:down
DROP TABLE IF EXISTS production_order_customers;
