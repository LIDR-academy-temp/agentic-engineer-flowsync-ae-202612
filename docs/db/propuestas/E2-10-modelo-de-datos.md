# E2-10 — Propuesta de modelo de datos: borrar una tarea

- **Fecha:** 2026-12-14
- **Historia:** [E2-10](../../backlog/E2-gestion-tareas/us-borrar-tarea.md)
- **ADR:** [0004 — Borrado lógico de tareas](../../adr/0004-borrado-logico-de-tareas.md)
- **Estado:** aceptada (ver [Decisión tomada](#decisión-tomada))

El modelo solo necesita una columna nueva, `tasks.deleted_at`. No hacen falta tablas ni relaciones nuevas.

`us-borrar-tarea-refinada.md` dice lo contrario (borrado físico, sin papelera y sin `deleted_at`). Esta
propuesta sigue la historia original y el ADR 0004, que recogen la decisión del 2026-12-10.

## Entidades y relaciones

La papelera no es una entidad: es un estado de `Task`, independiente de `status`.

| Relación | Cardinalidad | ¿Opcional? | Cambio |
|---|---|---|---|
| `users` → `tasks` (responsable) | 1 a N | La tarea tiene que tener responsable; un usuario puede no tener tareas | Ninguno. Las tareas en la papelera conservan su responsable |
| `users` → `auth_access_tokens` | 1 a N | El token tiene que tener usuario; un usuario puede no tener tokens | No afectada |

- **Cascada:** borrar un usuario seguiría eliminando físicamente sus tareas, también las de la papelera.
  El ADR 0004 lo asume y hoy el producto no borra usuarios.
- **`organizations`:** está en la base, sin relaciones y sin migración que la cree
  ([AUD-05](../auditoria-esquema.md#aud-05)). Queda fuera de este cambio.

## Columnas nuevas

| Columna | Tipo | Nulabilidad | Default y restricciones | Significado |
|---|---|---|---|---|
| `tasks.deleted_at` | `timestamptz` | `NULL` | Sin default, `CHECK` ni FK | `NULL` es activa; con valor, está en la papelera desde ese instante |

- **Filas existentes:** se quedan en `NULL`, sin reescribir datos.
- **Índice:** ninguno por ahora. El ADR pide medir antes de crear el parcial, y con los datos de prueba no
  hay nada que medir.
- **Vuelta atrás:** quitar la columna con tareas en la papelera las haría reaparecer. El `down` de la
  migración tiene que tenerlo en cuenta.

## Datos derivados (no se guardan)

- **«Está en la papelera»:** `deleted_at IS NOT NULL`. No hace falta un booleano ni un estado nuevo.
- **Quién la llevaba (CA-8):** sale de `assignee_id`, que no cambia mientras la tarea está borrada. Nombre e
  iniciales salen de `users`.
- **Vencida y tiempo en la papelera:** se calculan al consultar.
- **Restaurar (CA-8b):** basta con poner `deleted_at = NULL`; no se copia nada.

## Datos sensibles

- **`title`:** es texto libre y puede contener datos personales. Quien lo borre creerá que ha desaparecido,
  pero se conserva sin plazo y sin forma de purgarlo.
- **Responsable:** la papelera debe exponer solo `id`, `fullName` e `initials` (`TaskAssigneeTransformer`),
  nunca el email.
- **Acceso:** el registro es abierto (PA-10), así que cualquier cuenta verá la papelera.

## Consultas que cambian

Rutas relativas a `backend/app/controllers/`; líneas a la fecha de la propuesta.

| Operación | Archivo y línea | Hoy | Con la papelera |
|---|---|---|---|
| Lista y filtros | `tasks_controller.ts:70-84` | `Task.query()` | Excluir las borradas |
| Tarea suelta | `tasks_controller.ts:128` | `findOrFail` | 404 si está borrada |
| Cambio de estado | `task_statuses_controller.ts:54-58` | `findOrFail` y `save()` | 404 si está borrada |
| Cambio de fecha | `task_due_dates_controller.ts:56-62` | `findOrFail` y `save()` | 404 si está borrada |
| Borrado | `tasks_controller.ts:217-218` | `task.delete()` | Marcar `deleted_at` solo si sigue en `NULL`; si no afecta ninguna fila, 404 (CA-11) |
| Papelera | nueva | no existe | Solo las borradas, con responsable y `deletedAt` |
| Restaurar | nueva | no existe | Poner `NULL` solo a una tarea borrada |

- **Concurrencia:** con un `findOrFail` seguido de `save()`, dos borrados simultáneos responderían bien y el
  segundo cambiaría la fecha. Por eso la condición va en el propio `UPDATE`. Con estado y fecha pasa algo
  parecido si otra persona borra entre la lectura y la escritura.
- **Dónde excluir:** hooks `beforeFind` y `beforeFetch` en `Task`, con una salida explícita para la
  papelera y restaurar. Así una consulta nueva no puede olvidarlo. Estos hooks solo se disparan en
  lecturas que devuelven modelos; los `UPDATE` y las lecturas sin modelo necesitan la condición a mano.
- **Fuera del modelo:**
  - Spec viva: `openspec/specs/tasks/spec.md:188` («El borrado es definitivo») y `:198` («No hay papelera»).
  - Tests: `backend/tests/functional/tasks/delete.spec.ts`.
  - Texto OpenAPI: `tasks_controller.ts:197-199` («sin vuelta atrás»).
  - README: `docs/capabilities/tasks/README.md:104`.
  - Frontend: hoy no tiene borrado, así que la confirmación y la papelera son pantalla nueva.

## Preguntas abiertas

**Afectan al modelo**

1. ¿Hay que saber **quién borró** la tarea? CA-8 no lo pide. *Resuelta: no se añade `deleted_by`.*
2. ¿Cuánto se guarda lo borrado y quién puede purgarlo? El PRD lo deja abierto; se propone conservarlo sin
   plazo en este corte.
3. ¿Borrar y restaurar deben actualizar `updated_at`? «Intactos» (CA-8b) no lo menciona; se propone que sí.

**Afectan a la API y la pantalla**

4. ¿Qué responde restaurar una tarea que otra persona ya restauró, o que no existe?
5. CA-11 dice «ya no existe», pero la tarea está en la papelera. ¿El mensaje debe decirlo?
6. ¿Cómo se ordena la papelera y qué muestra además de responsable y fecha de borrado? Se propone lo más
   reciente primero, con título y estado.
7. ¿Qué ve quien tiene abierta una tarea que otra persona borra (PA-8)?
8. CA-7 sigue como **[PROPUESTO]**: ¿se borra solo desde la pantalla de la tarea?

## Decisión tomada

Se acepta el cambio mínimo: **solo la columna `deleted_at` en `tasks`**, nulable y de tipo `timestamptz`.
**Sin `deleted_by` ni tablas nuevas.** La migración está pendiente; el modelo resultante está en
[`docs/modelo-de-datos.md`](../../modelo-de-datos.md).

Consecuencia: lo que se borre no tendrá autor, tampoco si `deleted_by` se añade más tarde.
