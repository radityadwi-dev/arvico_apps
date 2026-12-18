ALTER TABLE products
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS min_stock numeric(14, 3) NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
  ADD COLUMN IF NOT EXISTS price numeric(14, 6) CHECK (price >= 0);

-- migrate:down
ALTER TABLE products
  DROP COLUMN IF EXISTS price,
  DROP COLUMN IF EXISTS min_stock,
  DROP COLUMN IF EXISTS category;
