---
name: db-auditar-esquema
description: Úsala para auditar o volver a auditar el esquema de la base de datos, antes de una migración grande y después de añadir tablas. Actualiza docs/db/auditoria-esquema.md sin perder los ids.
---

# Auditar el esquema

No cambia la base: solo actualiza `docs/db/auditoria-esquema.md`. Los comandos se lanzan desde la raíz.

## Preparación

Acceso de solo lectura en marcha (skill `db-acceso-agente`) y base migrada.
Comprobación: `postgres-lectura` responde a `SELECT 1`.

## Pasos

### 1. Delegar en `db-auditor`

Lanza el agente `db-auditor` pidiéndole la auditoría completa. No le pases el archivo anterior,
para que no se limite a confirmarlo.

Comprobación: cada hallazgo trae consulta y resultado; descarta los que no. Si dejó áreas sin
revisar, dilo en la respuesta final.

### 2. Comparar con `docs/db/auditoria-esquema.md`

Empareja por objeto (tabla, columna, índice, restricción), no por la redacción.

| Caso | Qué haces |
|---|---|
| Sigue igual | Conserva id, estado y clasificación |
| Cambió el detalle | Mismo id; actualiza texto y evidencia |
| Ya no aparece y el paso 3 lo confirma | Estado `resuelto (AAAA-MM-DD)`, con la fecha de hoy; la fila se queda |
| Ya estaba resuelto y reaparece | Mismo id, vuelve a `abierto` |
| Nuevo | Siguiente id libre, a continuación del mayor; nunca reutilices uno |

Si el archivo no existe, créalo numerando desde `AUD-01`.

### 3. Contrastar con las consultas de evidencia

```bash
docker compose exec -T db psql "postgresql://agente_lectura:agente_lectura@localhost/flowsync" \
  < scripts/db/auditoria-evidencias.sql
```

Comprobación: termina sin errores. Si contradice al agente, manda la salida de la consulta y
anótalo. Un hallazgo que el fichero no cubre se comprueba con su propia consulta en
`postgres-lectura`; no lo des por resuelto solo porque el agente no lo mencionó.

### 4. Actualizar el archivo

Edita, no reescribas: fecha, versión de PostgreSQL (`SELECT version()`), filas de la tabla,
"Revisado sin hallazgos" y consultas de evidencia.

Comprobación: `git diff docs/db/auditoria-esquema.md` no quita ninguna fila ni cambia ningún id o
clasificación decidida. Si el archivo aún no está en git, compara con lo que leíste antes de editar.

## Clasificación

La decide una persona. Tú rellenas solo "Propuesta"; en la columna de la decisión, `pendiente` o
`—`, y nunca sobrescribas lo que haya puesto alguien.

## Qué no hacer

- No corrijas los hallazgos aquí: cada corrección va en su propio change (ver `CLAUDE.md`).
- No ejecutes SQL que escriba ni conectes como el usuario dueño de la base.
- No borres filas ni renumeres.
- No copies datos personales ni hashes al archivo.
