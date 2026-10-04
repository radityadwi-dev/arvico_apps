ALTER TABLE production_orders
  ADD COLUMN IF NOT EXISTS price numeric(14, 6),
  ADD COLUMN IF NOT EXISTS schedule_delivery date;

-- migrate:down
ALTER TABLE production_orders
  DROP COLUMN IF EXISTS schedule_delivery,
  DROP COLUMN IF EXISTS price;
