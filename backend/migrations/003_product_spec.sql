ALTER TABLE products ADD COLUMN spec text NOT NULL DEFAULT '';

-- migrate:down
ALTER TABLE products DROP COLUMN spec;
