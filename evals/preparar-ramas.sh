#!/usr/bin/env bash
# Crea (si faltan) las dos ramas que miden los evals, ambas locales:
#   eval/con-harness  = la rama actual tal cual
#   eval/sin-harness  = la misma, sin .claude/, CLAUDE.md, AGENTS.md ni .mcp.json
# Parten de HEAD: lanzarlo desde la rama con el harness que se quiere medir.
set -eu
raiz=$(git rev-parse --show-toplevel)
cd "$raiz"
git rev-parse --verify -q eval/con-harness >/dev/null || git branch eval/con-harness HEAD
if ! git rev-parse --verify -q eval/sin-harness >/dev/null; then
  wt=$(mktemp -d)/sin
  git worktree add -q -b eval/sin-harness "$wt" HEAD
  ( cd "$wt" && git rm -rq .claude CLAUDE.md AGENTS.md .mcp.json \
      && git commit -qm "chore(eval): quita el harness para la variante sin-harness" )
  git worktree remove --force "$wt"
fi
git branch --list 'eval/*'
