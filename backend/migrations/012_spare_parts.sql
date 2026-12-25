CREATE TABLE spare_parts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  specification text NOT NULL DEFAULT '',
  unit text NOT NULL,
  min_stock numeric(14, 3) NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX spare_parts_name_idx ON spare_parts (name);
CREATE INDEX spare_parts_specification_idx ON spare_parts (specification);

CREATE TABLE spare_part_balances (
  spare_part_id bigint PRIMARY KEY REFERENCES spare_parts (id) ON DELETE CASCADE,
  current_stock numeric(14, 3) NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE spare_part_movements (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  spare_part_id bigint NOT NULL REFERENCES spare_parts (id) ON DELETE RESTRICT,
  movement_type text NOT NULL CHECK (movement_type IN ('IN', 'OUT', 'ADJUSTMENT')),
  quantity numeric(14, 3) NOT NULL CHECK (quantity > 0),
  adjustment_direction text,
  transaction_date timestamptz NOT NULL,
  notes text,
  created_by smallint NOT NULL REFERENCES owner_account (id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT spare_part_movement_adjustment_direction_ck CHECK (
    (movement_type = 'ADJUSTMENT' AND adjustment_direction IS NOT NULL
      AND adjustment_direction IN ('INCREASE', 'DECREASE'))
    OR (movement_type IN ('IN', 'OUT') AND adjustment_direction IS NULL)
  )
);

CREATE INDEX spare_part_movements_part_date_idx
  ON spare_part_movements (spare_part_id, transaction_date, id);
CREATE INDEX spare_part_movements_type_date_idx
  ON spare_part_movements (movement_type, transaction_date);

-- Movement rows are deliberately immutable through the API. A future reversal
-- should be a new movement with its own reason, not a destructive edit/delete.

-- migrate:down
DROP TABLE IF EXISTS spare_part_movements;
DROP TABLE IF EXISTS spare_part_balances;
DROP TABLE IF EXISTS spare_parts;
