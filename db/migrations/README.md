Future schema changes go here as numbered, idempotent SQL files
(e.g. `001_add_column.sql` using `ADD COLUMN IF NOT EXISTS`).
They are applied in order on every start by `web/scripts/db-setup.mjs`.
