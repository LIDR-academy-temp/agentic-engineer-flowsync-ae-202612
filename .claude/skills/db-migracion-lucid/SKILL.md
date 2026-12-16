---
name: db-migracion-lucid
description: Úsala para cualquier cambio de esquema (tablas, columnas, índices, restricciones o tipos). Genera la migración de Lucid, revisa su SQL sin aplicarlo, deja que la aplique una persona y comprueba el resultado.
---

# Cambiar el esquema con una migración de Lucid

Los comandos se lanzan desde `backend/`. El agente **no aplica ni revierte**: solo `--dry-run`
(lo impone `.claude/hooks/guard-migraciones.sh`). Parámetro: `<nombre>` de la migración.

Antes: el modelo está aceptado (skill `db-modelo-de-datos`) y el cambio tiene su change (`CLAUDE.md`).

## Ciclo

### 1. Generar

```bash
node ace make:migration <nombre>
```

Lucid decide el nombre del archivo (puede salir `<marca>_alter_<tabla>_table.ts` aunque pidas otro).
**No lo renombres.**

Comprobación: la salida dice `create database/migrations/...` y `git status` muestra solo ese archivo.

### 2. Escribir `up` y `down`, y revisar el SQL

```bash
node ace migration:run --dry-run --no-schema-generate
```

Sin `--no-schema-generate`, el `--dry-run` también regenera `database/schema.ts`.

Comprobación: el SQL es el que esperabas y `git status` no muestra cambios en `database/schema.ts`.
El `--dry-run` de `run` solo enseña `up`.

### 3. Lo aplica una persona

Entrégale el SQL, la lista de revisión contestada y el comando:

```bash
node ace migration:run                  # desarrollo
NODE_ENV=test node ace migration:run    # pruebas
```

Comprobación: la persona confirma que ha terminado sin errores. Después, revisa
`git diff database/schema.ts`: solo debe reflejar tu cambio. Si aparecen tablas que ninguna
migración crea, avisa y no las commitees.

### 4. Comprobar lo aplicado

```bash
node ace migration:status
node ace migration:rollback --dry-run --no-schema-generate
```

Y con `postgres-lectura`:

```sql
SELECT name, batch, migration_time FROM adonis_schema ORDER BY id DESC LIMIT 5;
```

Comprobación: la migración está `completed`, figura en `adonis_schema` con su lote, el SQL del
rollback deshace exactamente `up` y el catálogo (`information_schema`) coincide con lo esperado.
El rollback en seco cubre el último lote: puede incluir más de una migración.

### 5. Cerrar

Actualiza `docs/modelo-de-datos.md` (quita `PENDIENTE DE MIGRACION` de lo ya aplicado) y pasa
`npm run typecheck` y `npm test`.

## Qué revisar en el SQL

- [ ] **Filas existentes:** di qué valor reciben (`NULL`, el `DEFAULT` o un relleno). Compruébalo
  en el SQL, no lo supongas.
- [ ] **`NOT NULL` sin `DEFAULT`:** falla en una tabla con filas. Añade nulable, rellena y después
  exige `NOT NULL`, o da un valor por defecto.
- [ ] **`down`:** deshace exactamente `up`, ni más ni menos, en orden inverso.
- [ ] **Datos:** deshacer el esquema no es recuperar datos. Si `down` borra una columna o tabla,
  lo que hubiera dentro se pierde; dilo.
- [ ] **Transacción:** cada archivo va en la suya. Si falla el tercero, los dos primeros quedan
  aplicados: cada archivo tiene que dejar la base en un estado válido.

## Reglas

- Una migración aplicada **no se edita**: se escribe otra que la corrija.
- En producción solo se va hacia delante. `disableRollbacksInProduction: true` en
  `config/database.ts` (bloque `migrations`) lo impone; comprueba que está antes de contar con ello.
- `timestamptz` para instantes (`table.timestamp`); `date` para días sin hora (`table.date`).
- En las migraciones transaccionales, limita la espera del bloqueo como primera sentencia de `up`
  y de `down`:

```ts
this.schema.raw("SET LOCAL lock_timeout = '<espera>'")
```

- Índices sobre tablas con datos: en un archivo aparte, sin transacción. `SET LOCAL` no sirve aquí.

```ts
static disableTransactions = true

async up() {
  this.schema.raw('CREATE INDEX CONCURRENTLY <indice> ON <tabla> (<columnas>)')
}

async down() {
  this.schema.raw('DROP INDEX CONCURRENTLY IF EXISTS <indice>')
}
```

  Si falla, queda un índice `INVALID` que hay que borrar antes de repetir.

## Qué no hacer

- No ejecutes `migration:run`, `rollback`, `fresh`, `refresh`, `reset` ni `db:wipe` sin `--dry-run`,
  tampoco por `make migrate` o `make test`, que migran.
- No edites `database/schema.ts` a mano: se genera.
- No renombres ni edites una migración que ya esté en git.
