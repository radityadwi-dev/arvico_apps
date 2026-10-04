-- Reset the customer master to the approved list without deleting products or stock.
-- Products assigned to customers outside this list are deliberately detached first.
DO $$
DECLARE
  approved_names text[] := ARRAY[
    'MINDA-MAI', 'MINDA-MAA', 'EMSONIC', 'HORIZOYA', 'PANASONIC',
    'DAEBAEK', 'HIT', 'ZEUS', 'ISM', 'SSANG YONG INDONESIA',
    'TCK', 'TKI',  'WOOIN', 'YMI', 'ZINUS'
  ];
BEGIN
  -- production_orders.customer_id is NOT NULL and ON DELETE RESTRICT. Refuse
  -- rather than guessing a replacement customer or changing production history.
  IF EXISTS (
    SELECT 1
    FROM production_orders po
    JOIN customers c ON c.id = po.customer_id
    WHERE lower(c.name) <> ALL (SELECT lower(value) FROM unnest(approved_names) AS value)
  ) THEN
    RAISE EXCEPTION
      'Cannot reset customers: production_orders still reference a customer outside the approved master list';
  END IF;

  -- Preserve IDs for approved names even when their current spelling differs.
  UPDATE customers
  SET name = approved.name, updated_at = now()
  FROM unnest(approved_names) AS approved(name)
  WHERE lower(customers.name) = lower(approved.name)
    AND customers.name <> approved.name;

  -- Detach only product references to customers that are being removed.
  UPDATE products p
  SET customer_id = NULL, updated_at = now()
  WHERE p.customer_id IN (
    SELECT c.id
    FROM customers c
    WHERE lower(c.name) <> ALL (SELECT lower(value) FROM unnest(approved_names) AS value)
  );

  DELETE FROM customers c
  WHERE lower(c.name) <> ALL (SELECT lower(value) FROM unnest(approved_names) AS value);

  INSERT INTO customers (name)
  SELECT approved.name
  FROM unnest(approved_names) AS approved(name)
  ON CONFLICT (lower(name)) DO UPDATE
    SET name = EXCLUDED.name, updated_at = now();
END $$;

-- migrate:down
-- This master reset is intentionally not reversible: deleted legacy master rows
-- and their original product assignments cannot be reconstructed safely.
DO $$
BEGIN
  RAISE EXCEPTION '005_reset_customer_master is not reversible';
END $$;
