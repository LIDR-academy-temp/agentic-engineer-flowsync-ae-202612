#!/usr/bin/env bash
# Test de guard-migraciones.sh. No toca la base: pasa JSON al hook y mira el código.
set -uo pipefail

hook="$(cd "$(dirname "$0")/.." && pwd)/guard-migraciones.sh"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
fallos=0
total=0

caso() { # esperado(0 pasa | 2 bloquea) campo valor
  total=$((total + 1))
  jq -n --arg k "$2" --arg v "$3" '{tool_input: {($k): $v}}' | "$hook" >/dev/null 2>&1
  local real=$?
  if [ "$real" -eq "$1" ]; then
    echo "ok    [$1] ${3//$'\n'/⏎}"
  else
    echo "FALLA [esperado $1, fue $real] ${3//$'\n'/⏎}"
    fallos=$((fallos + 1))
  fi
}

echo "== Comandos que pasan"
caso 0 command "node ace migration:run --dry-run --no-schema-generate"
caso 0 command "node ace migration:rollback --dry-run"
caso 0 command "NODE_ENV=test node ace migration:run --dry-run"
caso 0 command "node ace migration:status"
caso 0 command "node ace make:migration add_x_to_y"
caso 0 command "cd backend && node ace migration:run --dry-run && git status"
caso 0 command $'node ace migration:run \\\n  --dry-run'
caso 0 command "npm test"

echo "== Comandos que bloquean"
for c in migration:run migration:rollback migration:fresh migration:refresh migration:reset db:wipe; do
  caso 2 command "node ace $c"
done
caso 2 command "cd backend && NODE_ENV=test node ace migration:run"
caso 2 command "node ace.js migration:run --force"
caso 2 command "node ace migration:run --no-schema-generate"
caso 2 command "node ace migration:run --dry-run=false"
caso 2 command "node ace migration:run --dry-run && node ace migration:run"
caso 2 command "node ace migration:run # --dry-run"
caso 2 command $'node ace migration:run --dry-run\nnode ace db:wipe'
caso 2 command $'node ace \\\n  migration:fresh'

echo "== Archivos"
mig="$tmp/backend/database/migrations"
mkdir -p "$mig" "$tmp/backend/app"
git -C "$tmp" init -q
touch "$mig/1_en_git.ts" "$mig/2_nueva.ts" "$tmp/backend/app/x.ts"
git -C "$tmp" add "$mig/1_en_git.ts" "$tmp/backend/app/x.ts"
caso 2 file_path "$mig/1_en_git.ts"
caso 0 file_path "$mig/2_nueva.ts"
caso 0 file_path "$mig/3_aun_no_existe.ts"
caso 0 file_path "$tmp/backend/app/x.ts"

echo "== $((total - fallos))/$total correctos"
[ "$fallos" -eq 0 ]
