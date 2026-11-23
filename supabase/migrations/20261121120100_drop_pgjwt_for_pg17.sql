-- Postgres 17 upgrade prerequisite: `pgjwt` is unsupported/deprecated.
-- It has no dependent objects in this project and is not used by app code.
DROP EXTENSION IF EXISTS pgjwt;
