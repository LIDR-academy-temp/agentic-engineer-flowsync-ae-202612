# Base de datos y harness del agente

## Convenciones del harness

- Generalizar: nada de valores de la demo (personas, ids, recuentos, fechas). Lo que cambia entre usos va como parámetro.
- Ampliar antes que duplicar: si una pieza ya cubre el caso, se amplía.
- Skills: .claude/skills/<nombre>/SKILL.md con name y description; la description dice cuándo usarla. El cuerpo lleva pasos, comandos exactos, comprobación de cada paso y qué no hacer. Unas 120 líneas como máximo; el detalle va en archivos junto a SKILL.md y los casos resueltos en ejemplos/.
- Agentes: .claude/agents/<nombre>.md con name, description, tools (las mínimas) y model, como adversarial-reviewer.md.
- Hooks: scripts ejecutables en .claude/hooks/ que leen el JSON de stdin con jq, como datos-que-no-salen.sh, registrados en el bloque hooks de .claude/settings.json. Cada uno lleva su test en .claude/hooks/tests/<hook>.test.sh, con casos que pasan y casos que bloquean, y el test se ejecuta al crearlo.
- Scripts: en scripts/db/, bash con set -euo pipefail e idempotentes. A la base se entra con docker compose exec -T db psql, sin depender de un psql instalado.
- Secretos: solo las credenciales de la base local de desarrollo, como en compose.yaml. Nada más.
- Material de clase: scripts-s3/ es el material de la sesión. Las piezas del harness se generalizan a partir de él y no lo citan como dependencia.
- Sin commits ni PR durante la sesión, aunque CLAUDE.md pida /commit al cerrar cada petición: se commitea al final, en la rama clase/s03.
- Cada pieza nueva tiene su entrada en el índice de docs/db/README.md: qué es, cuándo se usa y cómo se comprueba.

## Índice

| Pieza | Qué es | Cuándo se usa | Cómo se comprueba |
|---|---|---|---|
| `scripts/db/crear-rol-agente.sh` (`make db-rol-agente`) | Crea o actualiza el rol de solo lectura del agente | Al preparar el repo o tras recrear la base | La salida lista el rol; la segunda ejecución también termina bien |
| `.mcp.json` → `postgres-lectura` | Servidor MCP en modo restringido, conectado con ese rol a la base local | Para que el agente consulte la base | `/mcp` lo da por conectado; un `DELETE ... WHERE false` devuelve `Error validating query` |
| `.claude/skills/db-acceso-agente/SKILL.md` | Preparación y comprobación de las cuatro capas | Al dar o revisar el acceso | Seguir sus pasos: cada uno trae su resultado esperado |
| `.claude/settings.json` → `permissions` | Deniega `.env` y copias de seguridad; pide permiso para `psql`, `pg_dump` y `docker compose exec`; permite `git status`, `git diff` y `git log` | Siempre | Sección "Capa 3" de la skill |
| `.claude/hooks/guard-db.sh` | Hook PreToolUse (Bash): bloquea SQL de escritura o permisos y el corte de sesiones | Siempre; salta solo | `.claude/hooks/tests/guard-db.test.sh` |
| [`docs/db/auditoria-esquema.md`](auditoria-esquema.md) | Hallazgos del esquema, con id, estado y evidencia | Antes de tocar el esquema o de decidir qué corregir | Cada hallazgo cita una consulta que se puede repetir |
| `.claude/agents/db-auditor.md` | Agente que audita el esquema en solo lectura y devuelve el informe | Lo lanza la skill `db-auditar-esquema` | Su informe trae consulta y resultado por hallazgo, y no toca archivos |
| `.claude/skills/db-auditar-esquema/SKILL.md` | Audita y actualiza el archivo sin perder ids | Al auditar o reauditar, antes de una migración grande, tras añadir tablas | El `diff` del archivo no quita filas ni cambia ids |
| `scripts/db/auditoria-evidencias.sql` | Consultas al catálogo para comprobar los hallazgos a mano | Para contrastar una auditoría | Se ejecuta sin errores con el comando de su cabecera |
| [`docs/modelo-de-datos.md`](../modelo-de-datos.md) | Fuente de verdad del esquema, con lo pendiente de migrar marcado | Antes de cambiar el esquema y en toda migración que lo cambie | Coincide con el catálogo, salvo lo marcado como pendiente |
| `.claude/skills/db-modelo-de-datos/SKILL.md` | Propone el modelo de una historia, lo guarda en `docs/db/propuestas/` y actualiza el modelo al aceptarse | Cuando una historia o un ADR implica cambios en los datos | La propuesta trae los seis apartados y el modelo solo cambia tras aceptarla |
| `.claude/skills/db-migracion-lucid/SKILL.md` | Ciclo de una migración: generar, revisar el SQL, aplicar (una persona) y comprobar | En cualquier cambio de esquema | Cada paso trae su comprobación; el `--dry-run` no deja cambios en `database/schema.ts` |
| `.claude/hooks/guard-migraciones.sh` | Hook PreToolUse (Bash y Edit/Write): bloquea los comandos de `ace` que cambian el esquema sin `--dry-run` y la edición de migraciones que ya están en git | Siempre; salta solo | `.claude/hooks/tests/guard-migraciones.test.sh` |
| `.claude/hooks/check-modelo-datos.sh` | Hook Stop: avisa si cambian las migraciones y no `docs/modelo-de-datos.md` | Al terminar cada respuesta; salta solo | `.claude/hooks/tests/check-modelo-datos.test.sh` |
| `.claude/skills/db-depurar-consulta/SKILL.md` | Depura por partes una consulta contra un caso de prueba; caso resuelto en `ejemplos/` | Cuando una consulta se ejecuta sin errores y los números no cuadran | El resultado final coincide fila a fila con el caso, o queda escrito por qué no |
| `backend/database/queries/tareas_vencidas_por_responsable.sql` | Vencidas por responsable, incluidas las personas sin ninguna | Para saber cuánto tiene vencido cada responsable | Sale una fila por usuario: `docker compose exec -T db psql -U flowsync -d flowsync < <archivo>` |
| `.claude/skills/db-optimizar-consulta/SKILL.md` | Mide, propone un índice y compara antes y después | Cuando una consulta va lenta o se plantea un índice | Quedan los dos planes en `medidas/` y la entrada en `indices.md` |
| `scripts/db/semilla-volumen.sql` (`make db-volumen`) | Carga volumen solo en la base de desarrollo | Antes de medir, si hay pocas filas | Imprime los recuentos; repetirlo no inserta y por TCP se niega |
| [`docs/db/indices.md`](indices.md) y `docs/db/medidas/` | Motivo, medidas y coste de cada índice, con sus planes | Antes de crear o borrar un índice | Cada número está en un plan de `medidas/` |

El hook mira el texto del comando. Puede bloquear de más (un `apt-get update` dentro de
`docker compose exec`, o una de esas palabras dentro de una cadena) y no ve el SQL que va en
un fichero. El candado es el rol.

`guard-migraciones.sh` tampoco ve lo que ejecutan `make migrate`, `make test` o un script, y los
dos primeros aplican migraciones. Tampoco ve ediciones de migraciones hechas desde Bash.

## Definiciones

**Tarea vencida:** no está en la papelera (`deleted_at IS NULL`), no está hecha (`status <> 'done'`)
y su fecha límite es anterior a hoy. Vencer hoy todavía no cuenta, y una tarea sin fecha nunca vence.
En SQL, "hoy" es `CURRENT_DATE`, que depende de la zona horaria de la conexión.

**Discrepancia conocida:** el comentario de `Task.isOverdueOn` (`backend/app/models/task.ts`) dice que
una tarea hecha no vence, pero el código solo mira la fecha, no el estado. La API puede marcar como
vencida una tarea `done`. Tampoco mira `deleted_at`. Está sin corregir.
