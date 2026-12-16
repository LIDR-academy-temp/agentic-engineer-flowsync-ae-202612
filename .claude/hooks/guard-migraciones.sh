#!/usr/bin/env bash
# PreToolUse (Bash y Edit|Write). Bloquea (exit 2):
#   - aplicar, revertir o borrar el esquema con ace, salvo con --dry-run;
#   - editar una migración que ya está en git.
# Del comando solo ve el texto: no ve lo que hacen npm, make o un script.
set -uo pipefail

bloquea() {
  echo "Bloqueado por .claude/hooks/guard-migraciones.sh: $1." >&2
  echo "$2 No busques otra vía." >&2
  exit 2
}

# Si no se puede leer la entrada, se bloquea: no hay forma de revisarla.
entrada=$(cat)
cmd=$(printf '%s' "$entrada" | jq -r '.tool_input.command // empty') &&
  fichero=$(printf '%s' "$entrada" | jq -r '.tool_input.file_path // empty') || {
  echo "guard-migraciones: no se pudo leer la entrada (¿falta jq?)." >&2
  exit 2
}

if [ -n "$fichero" ]; then
  case "$fichero" in
    *backend/database/migrations/*)
      git -C "$(dirname "$fichero")" ls-files --error-unmatch -- "$(basename "$fichero")" >/dev/null 2>&1 &&
        bloquea "la migración ya está en git" "No se edita: escribe otra con node ace make:migration."
      ;;
  esac
  exit 0
fi

# Une las líneas continuadas, quita comentarios y deja un comando por línea, para
# que el --dry-run de uno no excuse a otro.
partes=$(printf '%s\n' "$cmd" |
  awk '/\\$/ { printf "%s ", substr($0, 1, length($0) - 1); next } { print }' |
  sed -E 's/(^|[[:space:]])#.*$//' |
  tr ';&|' '\n\n\n')

peligro='(^|[^[:alnum:]_.-])ace(\.js)?[[:space:]]+(.*[[:space:]])?(migration:(run|rollback|fresh|refresh|reset)|db:wipe)($|[^[:alnum:]_:-])'
en_seco='[[:space:]]--dry-run($|[^[:alnum:]_=-])'

# Sin `grep -q` al final de una tubería: con pipefail podría dejar pasar.
malos=$(grep -E -e "$peligro" <<<"$partes" | grep -vE -e "$en_seco")
[ -n "$malos" ] &&
  bloquea "comando que cambia el esquema sin --dry-run" \
    "Revisa el SQL con --dry-run --no-schema-generate y pide a la persona que lo aplique."

exit 0
