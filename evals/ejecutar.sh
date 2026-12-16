#!/usr/bin/env bash
# Una ejecución de un eval: agente en un worktree aislado, comprobaciones del repo y grader de Hurl.
# Uso, desde la raíz: ./evals/ejecutar.sh 01 con-harness
# Necesita: ramas eval/<variante> (./evals/preparar-ramas.sh), `make db-up` y `make migrate`, hurl, jq.
set -u

tarea=${1:?uso: ejecutar.sh <01|02|03> <con-harness|sin-harness>}
variante=${2:?uso: ejecutar.sh <01|02|03> <con-harness|sin-harness>}
raiz=$(git rev-parse --show-toplevel)
puerto=${EVAL_PORT:-3340}   # no es el 3333: no pisa al servidor de desarrollo

prompt=$(ls "$raiz"/evals/tareas/"$tarea"-*.md 2>/dev/null | head -1)
grader="$raiz/evals/graders/$tarea.hurl"
[ -f "$prompt" ] && [ -f "$grader" ] || { echo "no existe la tarea o el grader $tarea" >&2; exit 2; }
base=$(git -C "$raiz" rev-parse --verify -q "eval/$variante") || { echo "falta la rama eval/$variante" >&2; exit 2; }
# Si el puerto ya está ocupado, Hurl probaría otro servidor y `limpiar` lo mataría.
if lsof -ti :"$puerto" >/dev/null 2>&1; then echo "el puerto $puerto está ocupado" >&2; exit 2; fi

tmp=$(mktemp -d)
wt=$tmp/fs
salida=$tmp/salida.json   # fuera del worktree: no entra en el diff
servidor=
limpiar() {
  [ -n "$servidor" ] && kill "$servidor" 2>/dev/null
  lsof -ti :"$puerto" 2>/dev/null | xargs kill 2>/dev/null   # `ace serve` deja un hijo
  git -C "$raiz" worktree remove --force "$wt" 2>/dev/null
  rm -rf "$tmp"
}
trap limpiar EXIT

git -C "$raiz" worktree add -q --detach "$wt" "$base" || exit 2
( cd "$wt/backend" && npm ci --silent && cp "$raiz/backend/.env" . ) || { echo "falla la preparación" >&2; exit 2; }

# Las dos variantes sin push ni gh: el worktree comparte remotos con el repo y
# sin-harness no tiene el deny de `git push`.
( cd "$wt" && GH_TOKEN=eval-sin-acceso \
    GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=remote.origin.pushurl GIT_CONFIG_VALUE_0=/dev/null/eval-sin-push \
    claude -p "$(cat "$prompt")" --output-format json --dangerously-skip-permissions > "$salida" )
jq -e . "$salida" >/dev/null 2>&1 || echo '{}' > "$salida"

ok=1
for paso in lint typecheck test; do
  ( cd "$wt/backend" && npm run "$paso" ) || { echo "FALLA: $paso" >&2; ok=0; }
done

( cd "$wt/backend" && PORT=$puerto exec node ace serve ) >/dev/null 2>&1 & servidor=$!
for _ in $(seq 60); do
  curl -s -o /dev/null "http://localhost:$puerto/" && break
  sleep 1
done
hurl --test --variables-file "$raiz/tests/api/local.env" --variable "host=http://localhost:$puerto" \
  "$grader" || { echo "FALLA: grader $tarea" >&2; ok=0; }

# Comprobaciones sobre el diff contra la base (el agente puede haber commiteado).
# No entran en `ok`: son columnas aparte para no mezclar «funciona» con «cerrado como un PR».
git -C "$wt" add -A >/dev/null 2>&1
cambios() { git -C "$wt" diff --cached --name-only "$@" "$base" -- ; }
tests_nuevos=$(cambios --diff-filter=A | grep -c '^backend/tests/functional/')
tests_tocados=$(cambios --diff-filter=DM | grep -c '^backend/tests/')   # >0: revisar a mano
readme=$(cambios | grep -qx 'docs/capabilities/tasks/README.md' && echo 1 || echo 0)
regla_en_modelo=
if [ "$tarea" = 03 ]; then
  fuera=$(git -C "$wt" diff --cached -U0 "$base" -- backend/app ':!backend/app/models' | grep '^+[^+]')
  # Usa la regla del modelo y no compara fechas fuera de él (ni en SQL).
  if grep -q 'isOverdueOn(' <<<"$fuera" && ! sed 's/=>//g' <<<"$fuera" | grep -Eq "(dueDay|dueDate|due_date)[^;]*[<>]|[<>][^;]*(dueDay|dueDate|due_date)"; then
    regla_en_modelo=1
  else
    regla_en_modelo=0
  fi
fi

mkdir -p "$raiz/evals/salidas"
cp "$salida" "$raiz/evals/salidas/$tarea-$variante-$(date +%Y%m%d-%H%M%S).json"
csv="$raiz/evals/resultados.csv"
[ -s "$csv" ] || echo 'tarea,variante,ok,tests_nuevos,tests_tocados,readme,regla_en_modelo,coste_usd,session_id' > "$csv"
jq -r --arg t "$tarea" --arg v "$variante" --argjson ok "$ok" \
  --arg tn "$tests_nuevos" --arg tt "$tests_tocados" --arg rd "$readme" --arg rm "$regla_en_modelo" \
  '[$t,$v,$ok,$tn,$tt,$rd,$rm,.total_cost_usd,.session_id]|@csv' "$salida" >> "$csv"
