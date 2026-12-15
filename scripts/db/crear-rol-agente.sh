#!/usr/bin/env bash
# Crea (o pone al día) el rol de solo lectura del agente en la base local de
# desarrollo. Idempotente: si el rol existe, no se recrea ni cambia su
# contraseña; solo se vuelven a aplicar sus permisos y ajustes.
#
# Parámetros (variables de entorno):
#   AGENTE_ROL      nombre del rol             (agente_lectura)
#   AGENTE_CLAVE    contraseña, solo local     (igual que el rol; solo al crearlo)
#   AGENTE_TIMEOUT  statement_timeout del rol  (5s)
# Si cambias rol o clave, cambia también DATABASE_URI en .mcp.json.
set -euo pipefail

rol="${AGENTE_ROL:-agente_lectura}"
clave="${AGENTE_CLAVE:-$rol}"
timeout="${AGENTE_TIMEOUT:-5s}"

cd "$(dirname "$0")/../.."

# Usuario y base salen del propio contenedor (ver compose.yaml).
docker compose exec -T db sh -c 'exec psql -X -q -U "$POSTGRES_USER" -d "$POSTGRES_DB" "$@"' sh \
  -v ON_ERROR_STOP=1 -v rol="$rol" -v clave="$clave" -v timeout="$timeout" <<'SQL'
-- Un superusuario como AGENTE_ROL dejaría a la aplicación en solo lectura.
SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'rol' AND rolsuper) AS es_super \gset
\if :es_super
  DO $$ BEGIN RAISE EXCEPTION 'AGENTE_ROL es un superusuario: elige otro nombre'; END $$;
\endif
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L', :'rol', :'clave')
 WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'rol') \gexec
-- Lectura de todas las tablas, también de las que se creen después.
GRANT pg_read_all_data TO :"rol";
-- Red de seguridad, no candado: la propia conexión puede desactivarlo.
ALTER ROLE :"rol" SET default_transaction_read_only = on;
-- Una consulta del agente no puede quedarse colgada.
ALTER ROLE :"rol" SET statement_timeout = :'timeout';
\du :"rol"
SQL
