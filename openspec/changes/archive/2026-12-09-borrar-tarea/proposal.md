# Proposal

## Why

El PRD (RF-12) exige que cualquier tarea, propia o ajena, pueda borrarse y que tras confirmar desaparezca para todos. Hoy la API de tareas no tiene ninguna operación de borrado, así que la lista solo crece. La historia refinada está en `docs/backlog/E2-gestion-tareas/us-borrar-tarea-refinada.md`.

## What Changes

- Nueva ruta `DELETE /api/v1/tasks/:id`, dentro del grupo con `auth` de `backend/start/routes.ts`.
- El borrado es **físico**: se elimina la fila de `tasks`. Sin columna `deleted_at`, sin papelera, sin migración.
- Cualquier cuenta con sesión puede borrar cualquier tarea, sea o no la responsable.
- Borrar una tarea que no existe (por ejemplo, porque otra persona la borró antes) responde `404`, igual que el resto de rutas de tarea.
- Sin sesión válida responde `401` y no se borra nada.
- Un controlador nuevo en el patrón de los de tareas, con sus decoradores OpenAPI, y su documentación en el README de la capability.
- Tests functional de Japa aislados con `testUtils.db().withGlobalTransaction()`.

**Alcance de este change: solo la API.** La interfaz (el botón de borrar en la pantalla de la tarea, el diálogo de confirmación y el mensaje «ya no existe») irá en otro change. Por eso no se construye aquí la confirmación de CA-4 a CA-7: en la API esas reglas no tienen contenido, y ese change será el que las entregue.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `tasks`: se añade el requisito de borrado de una tarea (`DELETE /api/v1/tasks/:id`) con sus escenarios de API: CA-1, CA-2, CA-3, CA-8, CA-9, CA-10 y CA-11.

## Impact

- **Código:** `backend/start/routes.ts`, un controlador nuevo en `backend/app/controllers/`, y `backend/app/openapi/schemas.ts` solo si hace falta un esquema de respuesta nuevo.
- **API:** una operación nueva, sin cambios en las existentes. No es un cambio incompatible.
- **Datos:** el borrado destruye filas sin recuperación. Ninguna otra tabla referencia a `tasks`, así que no hay nada que borrar en cascada. No se toca la cascada de `assignee_id` desde `users`.
- **Documentación:** el diff regenerado de `.adonisjs/` (controladores y registro Tuyau) y `docs/capabilities/tasks/README.md`, en el mismo commit.
- **Fuera de alcance:** el frontend (por decisión de este change); PA-8, la lista viva (RF-18), el borrado en lote, saber quién borró, limitar quién puede borrar y la cascada desde `users` (por decisión de la historia refinada).
