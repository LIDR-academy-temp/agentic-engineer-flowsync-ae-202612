#!/usr/bin/env bash
# Test de check-modelo-datos.sh sobre un repo git temporal.
set -uo pipefail

hook="$(cd "$(dirname "$0")/.." && pwd)/check-modelo-datos.sh"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
fallos=0
total=0

caso() { # esperado(0 pasa | 2 bloquea) stop_hook_active descripción
  total=$((total + 1))
  jq -n --argjson a "$2" '{stop_hook_active: $a}' | CLAUDE_PROJECT_DIR="$tmp" "$hook" >/dev/null 2>&1
  local real=$?
  if [ "$real" -eq "$1" ]; then
    echo "ok    [$1] $3"
  else
    echo "FALLA [esperado $1, fue $real] $3"
    fallos=$((fallos + 1))
  fi
}
g() { git -C "$tmp" -c user.name=t -c user.email=t@example.com "$@"; }

mig="$tmp/backend/database/migrations"
mkdir -p "$mig" "$tmp/docs"
g init -q
echo a >"$mig/1.ts"
echo a >"$tmp/docs/modelo-de-datos.md"
g add . && g commit -qm base

caso 0 false "sin cambios"
echo b >"$mig/2.ts"
caso 2 false "migración nueva sin tocar el modelo"
caso 0 true "segunda parada: no entra en bucle"
echo b >"$tmp/docs/modelo-de-datos.md"
caso 0 false "migración y modelo cambiados"
rm "$mig/2.ts"
caso 0 false "solo cambia el modelo"
g checkout -q -- docs
echo b >"$mig/1.ts"
caso 2 false "migración modificada sin tocar el modelo"

echo "== $((total - fallos))/$total correctos"
[ "$fallos" -eq 0 ]
