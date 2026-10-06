
-- A customer PO can contain multiple production-order lines, and the same
-- customer PO number may also be reused across customers. Keep the PO number
-- as a searchable, non-unique attribute of each production-order row.
ALTER TABLE production_orders
  DROP CONSTRAINT IF EXISTS production_orders_po_number_key;

-- migrate:down
-- Re-adding the old constraint is only safe when no duplicate PO numbers have
-- been created after this migration. Never delete or merge those rows during a
-- rollback; leave the constraint absent if duplicates exist.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM production_orders
    GROUP BY po_number
    HAVING COUNT(*) > 1
  ) THEN
    ALTER TABLE production_orders
      ADD CONSTRAINT production_orders_po_number_key UNIQUE (po_number);
  END IF;
END $$;
