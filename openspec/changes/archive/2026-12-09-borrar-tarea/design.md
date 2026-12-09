## Context

Ver `proposal.md` — Why. Los requisitos están en `specs/tasks/spec.md`.

Punto de partida en el código:

- Las tareas viven en una sola tabla, `tasks`, que **ninguna otra tabla referencia**. Borrar una fila no arrastra nada en cascada.
- Las operaciones sobre una tarea concreta ya siguen un patrón: `Task.findOrFail(params.id)`, que el manejador de excepciones por defecto convierte en `404` cuando la tarea no existe. Así responden hoy `GET /tasks/:id`, `PATCH /tasks/:id/status` y `PUT /tasks/:id/due-date`.
- El grupo `/api/v1/tasks` de `start/routes.ts` ya lleva `.use(middleware.auth())`.
- Cada operación lleva los decoradores de `@foadonis/openapi`, y las formas que se repiten (`ErrorResponse`) están en `app/openapi/schemas.ts`.
- La suite functional comparte fichero SQLite con el servidor de desarrollo, así que los tests se aíslan con `testUtils.db().withGlobalTransaction()`.

## Goals / Non-Goals

**Goals:**

- Que una tarea borrada sea indistinguible de una que nunca existió para cualquier consulta de la API.
- Que el `401` y el `404` salgan de mecanismos que ya existen (el grupo con auth y `findOrFail`) y no de comprobaciones escritas a mano en la acción.
- Que cada scenario de la delta spec tenga su test functional.

**Non-Goals:**

- **La interfaz.** El botón de borrar en la pantalla de la tarea, la confirmación explícita, el aviso de que no hay vuelta atrás y el mensaje de «ya no existe» (CA-4 a CA-7, y la mitad de interfaz de CA-11) van en otro change.
- **PA-8.** Qué ve alguien cuya tarea abierta borra otra persona.
- **La lista viva (RF-18).** Una tarea borrada desaparece de la lista de los demás cuando la cargan, no sola.
- **Borrar varias tareas a la vez.**
- **Saber quién borró una tarea.** No se registra autoría ni marca de tiempo del borrado.
- **Limitar quién puede borrar.** Los roles siguen planos.
- **Cambiar la cascada desde `users`.** `tasks.assignee_id` sigue con `onDelete('CASCADE')`.

## Decisions

### 1. Borrado físico, sin columna `deleted_at`

`DELETE` elimina la fila de `tasks`. No hay migración.

**Alternativa descartada: borrado lógico** con una columna `deleted_at` que marque la tarea y la oculte.

**Motivo:**
- **El producto ya ha decidido que no hay papelera** (CA-8, PA-2 del PRD). Un borrado lógico guardaría datos que nadie puede ver ni recuperar: coste sin ningún uso.
- **Exigiría un filtro en cada consulta.** La lista, la consulta suelta, el cambio de estado y la fecha tendrían que excluir las marcadas. Basta con olvidar uno para que una tarea borrada vuelva a aparecer o se pueda modificar, y la spec exige justo lo contrario: que sea indistinguible de una que nunca existió.
- **Contradiría la promesa** de CA-8 y CA-9 («el borrado la destruye»): la tarea seguiría en la base de datos.

Si algún día se revisa PA-2 y se quiere una papelera, ese change tendrá que introducir el borrado lógico con todas sus consecuencias. No se adelanta aquí «por si acaso».

### 2. `204` sin cuerpo

La respuesta correcta no lleva cuerpo, y se marca con `response.noContent()` sin pasar por `serialize()`.

**Alternativa descartada:** `200` con la tarea borrada en `{ data: ... }`. Devolver la representación de algo que ya no existe invita a usarla como si siguiera viva, y quien llama ya tiene la tarea que pidió borrar.

### 3. Una tarea que no existe es `404`, también si se acaba de borrar

Se busca con `findOrFail` antes de borrar, igual que las demás operaciones sobre una tarea.

**Alternativa descartada:** responder `204` también cuando la tarea ya no existe, como borrado idempotente «por código». CA-11 exige que a quien llega tarde **se le diga que la tarea ya no existe**, y un `204` le diría que acaba de borrarla él. El borrado sigue siendo idempotente donde importa, en el estado del servidor: repetirlo no cambia nada. Además, `404` es lo que ya responden `status` y `due-date` ante una tarea inexistente, así que el frontend tendrá un único caso que tratar.

### 4. La acción vive en `TasksController`, como `destroy`

Borrar actúa sobre la tarea entera, no sobre una parte suya. `TaskStatusesController` y `TaskDueDatesController` existen porque gestionan sub-recursos (`/status`, `/due-date`). El borrado es la operación sobre `/tasks/:id`, que ya es de `TasksController` (`show`).

**Alternativa descartada:** un `TaskDeletionsController` aparte. Partiría el recurso sin ningún motivo que lo justifique.

### 5. La sesión la pone el grupo, no la acción

La ruta se declara dentro del grupo de tareas, que ya aplica `middleware.auth()`. El `401` de CA-10 sale de ahí por construcción, sin una comprobación en la acción que alguien pudiera quitar. Un test lo sujeta de todos modos, porque mover la ruta fuera del grupo no daría ningún error de compilación.

## Risks / Trade-offs

- **[Borrado sin confirmación hasta que llegue la interfaz]** Entre este change y el del frontend, la operación existe sin ningún guardarraíl. → La interfaz actual no la llama, así que solo la alcanza quien use la API directamente con un token. El change del frontend es el que entrega CA-4 a CA-7, y la historia lo deja escrito.
- **[Registro abierto multiplicado por borrado irreversible (PA-10)]** Cualquiera que se registre puede vaciar el tablero con un bucle de `DELETE`. → Fuera de alcance por decisión explícita (roles planos, sin autoría). Es irrelevante en una demo local y deja de serlo en cuanto se despliegue.
- **[Carrera entre un cambio de estado y un borrado]** Un `PATCH /status` o un `PUT /due-date` sobre una tarea recién borrada recibe `404`. → Es el comportamiento que ya especifican esos requisitos. Traducirlo a un mensaje comprensible es trabajo del change de interfaz.
- **[Tests contra la base de datos de desarrollo]** Un test de borrado sin aislamiento borraría datos reales. → Transacción global en `group.each.setup`, como el resto de la suite; nunca truncate.

## Migration Plan

Sin migración de datos. Para desplegar basta con publicar el código. Para volver atrás se revierte el commit: la ruta desaparece y no queda ningún dato en un estado intermedio. Las tareas que ya se hayan borrado no se recuperan, por definición.
