## Why

RF-12 del PRD exige que cualquier tarea, propia o ajena, se pueda borrar, y hoy la API no ofrece ninguna forma de hacerlo: lo que ya no se va a hacer se queda en la lista para siempre como ruido. Este change entrega la mitad de servidor de la historia refinada [E2-10](../../../docs/backlog/E2-gestion-tareas/us-borrar-tarea-refinada.md); la interfaz, que es donde vive el guardarraíl de la confirmación, irá en un change aparte.

## What Changes

- **Nueva operación `DELETE /api/v1/tasks/:id`**, dentro del grupo de tareas que ya exige sesión. Borra la tarea de forma definitiva y responde `204` sin cuerpo.
- **Cualquier cuenta con sesión puede borrar cualquier tarea**, sea o no su responsable. Roles planos, igual que el cambio de estado.
- **El borrado es físico.** La tarea deja de existir: no aparece en ninguna lista —tampoco acotando por `done`—, consultarla devuelve `404` y no existe ninguna operación para recuperarla.
- **Borrar lo que ya no existe es un `404`**, no un fallo del servidor, y no cambia nada en el espacio.
- **El requisito de sesión se amplía** para cubrir también el borrado.
- La operación queda descrita en el documento OpenAPI servido, con sus respuestas `204`, `401` y `404`, y en el README de la capability.

Criterios de la historia que cubre en la API: **CA-1, CA-2, CA-3, CA-8, CA-9, CA-10 y CA-11**.

Quedan fuera **CA-4, CA-5, CA-6 y CA-7** (confirmación, aviso de irreversibilidad, cancelar y borrar solo desde la pantalla de la tarea): son de interfaz y van en el change del frontend. Una API que borra sin preguntar es correcta: la confirmación es responsabilidad de quien la llama.

## Capabilities

### New Capabilities

Ninguna. Borrar es una operación sobre la tarea, no una capability aparte.

### Modified Capabilities

- `tasks`: se añade el borrado de cualquier tarea, su carácter definitivo y la respuesta ante una tarea que ya no existe; y el requisito *Las tareas exigen sesión* pasa a incluir el borrado.

## Impact

**Backend.**
- `start/routes.ts`: una ruta nueva en el grupo de tareas.
- Un controlador de tareas: una acción nueva con sus decoradores OpenAPI.
- `.adonisjs/`: diff regenerado del mapa de controladores y del registro de rutas.
- Sin migración, sin validador y sin transformer nuevos: no hay cuerpo de entrada ni de salida.

**Tests.** Fichero nuevo en `backend/tests/functional/tasks/`, aislado con transacción global.

**Documentación.** `docs/capabilities/tasks/README.md`.

**Frontend.** Ninguno en este change.

**Riesgos.** El borrado es irreversible, y entre este change y el de la interfaz la operación existe sin confirmación en ningún sitio. Hoy solo la alcanza quien llame a la API directamente; ver `design.md`.
