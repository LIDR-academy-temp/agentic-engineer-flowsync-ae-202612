-- Consultas al catálogo para comprobar a mano los hallazgos de una auditoría de
-- esquema. Solo leen. Desde la raíz del repo:
--
--   docker compose exec -T db psql "postgresql://agente_lectura:agente_lectura@localhost/flowsync" \
--     < scripts/db/auditoria-evidencias.sql
--
-- El rol cuyos permisos se miran se cambia con: -v rol=<nombre>
\set ON_ERROR_STOP on
\pset pager off
\if :{?rol}
\else
  \set rol agente_lectura
\endif

\echo '== Versión'
SELECT version();

\echo '== Restricciones de cada tabla (una tabla sin restricciones sale con la fila vacía)'
SELECT c.relname AS tabla, con.contype, con.conname, pg_get_constraintdef(con.oid) AS definicion
FROM pg_class c
LEFT JOIN pg_constraint con ON con.conrelid = c.oid
WHERE c.relnamespace = 'public'::regnamespace
  AND c.relkind IN ('r', 'p')
  AND c.relname NOT IN ('adonis_schema', 'adonis_schema_versions')
ORDER BY 1, 2, 3;

\echo '== Índice de cada clave foránea (indexada = hay un índice completo que empieza por sus columnas)'
SELECT con.conrelid::regclass AS tabla, con.conname, pg_get_constraintdef(con.oid) AS definicion,
       EXISTS (
         SELECT 1 FROM pg_index i
         WHERE i.indrelid = con.conrelid AND i.indisvalid AND i.indpred IS NULL
           AND (string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(con.conkey)] @> con.conkey
       ) AS indexada
FROM pg_constraint con
JOIN pg_class c ON c.oid = con.conrelid
WHERE con.contype = 'f'
  AND c.relnamespace = 'public'::regnamespace
  AND c.relname NOT IN ('adonis_schema', 'adonis_schema_versions')
ORDER BY 1, 2;

\echo '== Columnas: tipo, longitud, nulos y valor por defecto'
SELECT col.table_name, col.column_name, col.data_type, col.character_maximum_length AS len,
       col.is_nullable, col.column_default
FROM information_schema.columns col
JOIN information_schema.tables t USING (table_schema, table_name)
WHERE col.table_schema = 'public' AND t.table_type = 'BASE TABLE'
  AND col.table_name NOT IN ('adonis_schema', 'adonis_schema_versions')
ORDER BY col.table_name, col.ordinal_position;

\echo '== Índices y uso (idx_scan depende de la carga: en una base local no dice nada del uso real)'
SELECT i.indrelid::regclass AS tabla, i.indexrelid::regclass AS indice, i.indisvalid AS valido,
       pg_get_indexdef(i.indexrelid) AS definicion, s.idx_scan
FROM pg_index i
JOIN pg_class c ON c.oid = i.indrelid
LEFT JOIN pg_stat_user_indexes s ON s.indexrelid = i.indexrelid
WHERE c.relnamespace = 'public'::regnamespace
  AND c.relname NOT IN ('adonis_schema', 'adonis_schema_versions')
ORDER BY 1, 2;

\echo '== Índices duplicados (sin filas = ninguno)'
SELECT i.indrelid::regclass AS tabla, array_agg(i.indexrelid::regclass) AS indices
FROM pg_index i
JOIN pg_class c ON c.oid = i.indrelid
WHERE c.relnamespace = 'public'::regnamespace
  AND c.relname NOT IN ('adonis_schema', 'adonis_schema_versions')
GROUP BY i.indrelid, i.indkey::text, i.indclass::text, i.indpred::text, i.indexprs::text
HAVING count(*) > 1;

\echo '== Roles que hereda el rol del agente'
SELECT r.rolname AS miembro, g.rolname AS hereda
FROM pg_auth_members m
JOIN pg_roles r ON r.oid = m.member
JOIN pg_roles g ON g.oid = m.roleid
WHERE r.rolname = :'rol';
