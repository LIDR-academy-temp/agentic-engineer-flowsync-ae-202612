#!/usr/bin/env bash
# Test de guard-db.sh. No toca la base: solo pasa JSON al hook y mira el código.
set -uo pipefail

hook="$(cd "$(dirname "$0")/.." && pwd)/guard-db.sh"
fallos=0
total=0

caso() { # esperado(0 pasa | 2 bloquea) comando
  total=$((total + 1))
  jq -n --arg c "$2" '{tool_input: {command: $c}}' | "$hook" >/dev/null 2>&1
  local real=$?
  if [ "$real" -eq "$1" ]; then
    echo "ok    [$1] ${2//$'\n'/⏎}"
  else
    echo "FALLA [esperado $1, fue $real] ${2//$'\n'/⏎}"
    fallos=$((fallos + 1))
  fi
}

psql='docker compose exec -T db psql -U app -d app'

echo "== Pasan"
caso 0 "$psql -c 'SELECT * FROM t'"
caso 0 "$psql -c 'SELECT last_update, updated_at, deleted_at FROM t'"
caso 0 "psql -c 'SELECT insert_count, drop_rate, is_granted, altered_by FROM t'"
caso 0 "$psql -c '\\dt'"
caso 0 "git log --grep update"
caso 0 "npm update"
caso 0 "grep -rn DELETE backend/start"
caso 0 "make db-rol-agente"

echo "== Bloquean: escritura y permisos"
for verbo in DELETE UPDATE INSERT DROP TRUNCATE ALTER GRANT REVOKE; do
  caso 2 "$psql -c '$verbo x'"
done
caso 2 "psql -c 'delete from t'"
caso 2 "/usr/bin/psql -c 'DELETE FROM t'"
caso 2 "echo 'DROP TABLE t' | $psql"
caso 2 "$psql <<SQL
update t set a = 1;
SQL"
caso 2 "printf 'SELECT 1;\\nDELETE FROM t' | psql"
caso 2 "docker compose -f compose.yaml exec db psql -c 'TRUNCATE t'"
caso 2 "docker-compose exec db sh -c 'echo \"DELETE FROM t\" | psql'"
caso 2 "docker exec base psql -c 'DELETE FROM t'"

echo "== Bloquean: sesiones"
caso 2 "$psql -c 'SELECT pg_terminate_backend(1)'"
caso 2 "psql -c 'select PG_CANCEL_BACKEND(1)'"
caso 2 "node -e 'q(\"select pg_terminate_backend(1)\")'"

echo "== $((total - fallos))/$total correctos"
[ "$fallos" -eq 0 ]
