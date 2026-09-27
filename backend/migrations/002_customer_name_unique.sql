CREATE UNIQUE INDEX customers_name_lower_unique_idx ON customers (lower(name));

-- migrate:down
DROP INDEX IF EXISTS customers_name_lower_unique_idx;
