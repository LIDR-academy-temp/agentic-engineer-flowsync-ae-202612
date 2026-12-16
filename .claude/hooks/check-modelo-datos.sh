#!/usr/bin/env bash
# Stop: si hay cambios sin commitear en las migraciones y ninguno en el modelo de
# datos, pide actualizarlo o explicar por qué no hace falta (exit 2, una vez).
set -uo pipefail

# Si ya se está respondiendo a un aviso de Stop, no se repite: evita el bucle.
[ "$(jq -r '.stop_hook_active // false' 2>/dev/null)" = "true" ] && exit 0

raiz="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}"
cambios() { git -C "$raiz" status --porcelain -- "$1" 2>/dev/null; }

[ -n "$(cambios backend/database/migrations)" ] || exit 0
[ -z "$(cambios docs/modelo-de-datos.md)" ] || exit 0

echo "Hay cambios en backend/database/migrations/ y ninguno en docs/modelo-de-datos.md." >&2
echo "Actualízalo (con lo no aplicado marcado PENDIENTE DE MIGRACION) o explica por qué no hace falta." >&2
exit 2
