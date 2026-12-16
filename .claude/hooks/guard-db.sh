#!/usr/bin/env bash
# PreToolUse (Bash): cuarta capa del acceso del agente a la base. Bloquea (exit 2)
#   - SQL que escribe o cambia permisos enviado con psql o docker compose exec;
#   - cualquier pg_terminate_backend o pg_cancel_backend, venga por donde venga.
# Solo ve el texto del comando: no lee ficheros .sql ni scripts. El candado de
# verdad es el rol de la base (ver docs/db/README.md).
set -uo pipefail

# Si no se puede leer la entrada, se bloquea: no hay forma de revisarla.
cmd=$(jq -r '.tool_input.command // empty') || {
  echo "guard-db: no se pudo leer el comando (¿falta jq?)." >&2
  exit 2
}

# En una sola línea, y los \n \t escritos a mano cuentan como espacios.
plano=$(printf '%s' "$cmd" | tr '\n' ' ' | sed 's/\\[nrt]/ /g')

tiene() { printf '%s' "$plano" | grep -qiE -e "$1"; }

bloquea() {
  echo "Bloqueado por .claude/hooks/guard-db.sh: $1." >&2
  echo "El agente solo lee la base. No reescribas el comando ni busques otra vía: si el cambio hace falta, pídeselo a la persona." >&2
  exit 2
}

tiene 'pg_(terminate|cancel)_backend' && bloquea "cortar o cancelar sesiones de la base"

# Palabra completa: `_` cuenta como letra, así que last_update no coincide.
borde_i='(^|[^[:alnum:]_])'
borde_f='($|[^[:alnum:]_])'
cliente="${borde_i}psql${borde_f}|docker(-| +)compose( [^;&|]*)? exec${borde_f}"
escritura="${borde_i}(delete|update|insert|drop|truncate|alter|grant|revoke)${borde_f}"

tiene "$cliente" && tiene "$escritura" && bloquea "SQL que escribe o cambia permisos"

exit 0
