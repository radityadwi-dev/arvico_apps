ALTER TABLE customers ADD COLUMN IF NOT EXISTS customer_code text;

CREATE UNIQUE INDEX IF NOT EXISTS customers_customer_code_unique_idx
  ON customers (customer_code);

UPDATE customers AS c
SET customer_code = approved.customer_code, updated_at = now()
FROM (VALUES
  ('01/001', 'MINDA-MAI'),
  ('01/002', 'MINDA-MAA'),
  ('01/003', 'EMSONIC'),
  ('01/004', 'HORIZOYA'),
  ('01/005', 'PANASONIC'),
  ('01/006', 'DAEBAEK'),
  ('01/007', 'HIT'),
  ('01/008', 'ZEUS'),
  ('01/009', 'ISM'),
  ('01/010', 'SSANG YONG INDONESIA'),
  ('01/011', 'TCK'),
  ('01/012', 'TKI'),
  ('01/013', 'WOOIN'),
  ('01/014', 'YMI'),
  ('01/015', 'ZINUS')
) AS approved(customer_code, name)
WHERE c.name = approved.name;

-- migrate:down
ALTER TABLE customers DROP CONSTRAINT IF EXISTS customers_customer_code_key;
DROP INDEX IF EXISTS customers_customer_code_unique_idx;
ALTER TABLE customers DROP COLUMN IF EXISTS customer_code;
