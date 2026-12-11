-- Se ejecuta una sola vez, cuando la imagen crea la base de desarrollo con el
-- volumen vacío. La librería la precarga `compose.yaml`.
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
