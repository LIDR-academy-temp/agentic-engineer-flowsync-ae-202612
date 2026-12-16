---
name: db-modelo-de-datos
description: Úsala cuando una historia o un ADR implica cambios en los datos (entidades, relaciones, columnas o restricciones), antes de escribir ninguna migración. Propone el modelo, lo guarda en docs/db/propuestas/ y, al aceptarse, actualiza docs/modelo-de-datos.md.
---

# Modelar los datos de una historia

Solo documenta: no escribe migraciones ni cambia la base. Los comandos se lanzan desde la raíz.
Parámetros: `<historia>` (su identificador; si el cambio nace solo de un ADR, `adr-NNNN`).

## Preparación

Acceso de solo lectura en marcha (skill `db-acceso-agente`) y base migrada.
Comprobación: `postgres-lectura` responde a `SELECT 1`.

## Pasos

### 1. Leer la historia y el ADR

```bash
ls docs/adr docs/backlog/*/
```

Lee la historia, el ADR que la gobierne y `docs/modelo-de-datos.md`.

Comprobación: sabes el estado del ADR. Si está reemplazado o solo «Propuesto», o si hay otra versión de
la historia que lo contradice, dilo antes de proponer nada.

### 2. Mirar el esquema real con `postgres-lectura`

```sql
SELECT table_name, column_name, data_type, character_maximum_length, is_nullable, column_default
FROM information_schema.columns WHERE table_schema='public' ORDER BY table_name, ordinal_position;

SELECT conrelid::regclass AS tabla, conname, pg_get_constraintdef(oid) AS def
FROM pg_constraint WHERE connamespace='public'::regnamespace ORDER BY 1,2;
```

Comprobación: compara con `docs/modelo-de-datos.md`, descontando lo marcado como pendiente. Anota cada
diferencia en la propuesta y contrástala con `docs/db/auditoria-esquema.md`.

### 3. Proponer en modo plan

Entra en modo plan (`EnterPlanMode`). La propuesta lleva estos apartados:

1. **Entidades y relaciones** afectadas, con cardinalidad y opcionalidad de cada lado.
2. **Columnas nuevas** con tipo, nulabilidad y restricciones.
3. **Datos derivados**, que no se guardan, y de dónde salen.
4. **Datos sensibles**.
5. **Consultas que cambian**, con archivo y línea.
6. **Preguntas abiertas**.

Para el apartado 5:

```bash
grep -rnE "<Modelo>\.|related\('<relación>'\)|preload\('<relación>'\)|from\('<tabla>'\)" backend/app backend/tests
```

Antes de presentarla, repasa:

- [ ] **Derivados:** ninguna columna guarda algo que se pueda calcular.
- [ ] **Tipos:** instantes en `timestamptz`, días sin hora en `date`, longitudes iguales a las del validador.
- [ ] **Restricciones:** lo que solo garantiza la aplicación (`NOT NULL`, `CHECK`, `UNIQUE`, `ON DELETE`)
  está en la base o justificado.
- [ ] **Datos sensibles:** qué se expone, a quién, cuánto se conserva y qué pasa al borrar.
- [ ] **Normalización:** cada dato vive en un solo sitio y no hay tablas que dupliquen a otra.
- [ ] **Opcionalidad:** si un lado opcional lo es de verdad. Compruébalo contra la historia, el validador
  y los datos, no contra la nulabilidad que ya tenga la columna.

Comprobación: los seis apartados están, y cada fila del 5 cita archivo y línea (o dice «nueva»).

### 4. Guardar la propuesta

Sal del modo plan (`ExitPlanMode`) y guárdala en `docs/db/propuestas/<historia>-modelo-de-datos.md`, con
fecha, enlaces a la historia y al ADR, y estado `propuesta`.

Comprobación: `ls docs/db/propuestas/<historia>-modelo-de-datos.md`.

Aprobar el plan permite guardarlo; no significa que el modelo esté aceptado. Pregúntalo.

### 5. Cuando se acepte

En la propuesta: estado `aceptada` y, debajo, «Decisión tomada» con lo elegido y lo descartado.

En `docs/modelo-de-datos.md`:

- Diagrama `erDiagram` de Mermaid con el modelo resultante.
- Claves marcadas (`PK`, `FK`, `UK`) y opcionalidad de cada relación en su cardinalidad.
- Lo aceptado y aún sin migrar, con la marca `PENDIENTE DE MIGRACION` en la columna o tabla.
- Debajo, **cinco líneas de decisiones como máximo**: resume o sustituye las antiguas, no acumules.

Comprobación: `git diff docs/modelo-de-datos.md` solo refleja lo aceptado, y cada `PENDIENTE` corresponde
a algo que no sale en las consultas del paso 2.

## Qué no hacer

- No escribas ni ejecutes migraciones, ni SQL que escriba: van en su change (ver `CLAUDE.md`).
- No toques `docs/modelo-de-datos.md` con una propuesta sin aceptar.
- No añadas columnas ni tablas «por si acaso»: cada una sale de un criterio o de un ADR.
- No reabras en silencio la decisión de un ADR aceptado.
- No copies datos personales ni hashes a los documentos.
