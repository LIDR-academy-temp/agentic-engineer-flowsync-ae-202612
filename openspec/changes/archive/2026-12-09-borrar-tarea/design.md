# Design

## Context

La capability `tasks` expone hoy cinco rutas bajo `/api/v1/tasks`, todas en un único grupo con `.use(middleware.auth())` (`backend/start/routes.ts`). Ninguna borra. El modelo `Task` no declara columnas (extiende el esquema generado) y `tasks` no tiene dependientes: solo `assignee_id` apunta a `users`. Las rutas con `:id` resuelven la tarea con `Task.findOrFail(params.id)`, y el handler de excepciones ya convierte ese fallo en un `404` con la forma `{ errors: [{ message }] }` (`ErrorResponse`). Motivación y alcance: ver `proposal.md`; requisitos: ver `specs/tasks/spec.md`.

## Goals / Non-Goals

**Goals:**
- Una operación de borrado que sea una pieza más del patrón existente: mismo grupo, misma auth, mismo `404`, mismos decoradores OpenAPI.
- Que el borrado concurrente (dos cuentas sobre la misma tarea) acabe en `204` + `404`, nunca en un `5xx`.

**Non-Goals:**

Tomados de «Fuera de alcance» de la historia refinada:
- PA-8: qué ve alguien cuya tarea abierta borra otra persona.
- La lista viva (RF-18): la actualización automática de la lista.
- El borrado en lote.
- Saber quién borró una tarea.
- Limitar quién puede borrar: los roles siguen siendo planos.
- Cambiar la cascada `onDelete('CASCADE')` desde `users`.

Y, por decisión de este change:
- La interfaz: el botón de borrar en la pantalla de la tarea, el diálogo de confirmación y el mensaje «ya no existe». La confirmación de CA-4 a CA-7 es de la interfaz, y la API no la exige ni la simula. Irá en otro change.

## Decisions

**0. Borrado físico, no lógico.**
El borrado elimina la fila de `tasks` (`DELETE`). No hay columna `deleted_at` ni migración.
*Alternativa descartada: borrado lógico* (columna `deleted_at` y filtrar las tareas borradas en cada consulta). *Motivo:* el producto ya dice que no hay papelera (CA-8) y que la pérdida es irreversible (RF-12), así que conservar la fila no aporta nada que alguien pueda usar. Costaría además una migración y un filtro en cada lectura, y cualquier consulta que olvidara el filtro mostraría tareas «borradas». Además dejaría un dato recuperable que la historia afirma que no existe. Decisión tomada por el equipo antes de proponer el change.

**1. El handler es `TasksController.destroy`, no un controlador nuevo.**
`TaskStatusesController` y `TaskDueDatesController` existen porque cuelgan de un sub-recurso (`:id/status`, `:id/due-date`) y cada uno tiene su propio validador. El borrado es una operación sobre la tarea misma, no tiene cuerpo ni validador, y encaja con `index/store/show`.
*Alternativa descartada:* un `TaskDeletionsController` por simetría. Añadiría un fichero y una entrada en el registro generado sin separar nada.

**2. Respuesta `204` sin cuerpo, vía `response.noContent()`.**
No pasa por `serialize()`: no hay nada que envolver en `{ data }`. `ctx.serialize()` es una convención para respuestas con payload, y el spec solo pide «`204` sin cuerpo».
*Alternativa descartada:* `200` con la tarea borrada. Devolvería datos de algo que ya no existe y costaría un transformer.
`noContent()` existe en `@adonisjs/http-server` (`build/src/response.d.ts`); su firma exacta se comprueba al implementar, según la advertencia del CLAUDE.md sobre versiones.

**3. Una sola operación atómica contra la BD, y `404` si afectó 0 filas.**
`findOrFail` seguido de `delete()` deja una ventana: dos `DELETE` simultáneos pasan ambos el `findOrFail`, y el segundo borra una fila que ya no está. Para que CA-11 sea fiable, el borrado se resuelve con un `DELETE ... WHERE id = ?` y el número de filas afectadas decide: 1 → `204`, 0 → `404`. El `404` sale con la **misma forma** que el resto de rutas de tarea; cómo se lanza exactamente (reutilizando el error que ya usa `findOrFail`) se verifica contra los `.d.ts` de Lucid 22 al implementar.
*Alternativa:* `findOrFail` + `task.delete()`, igual que `PATCH :id/status`. Es más legible, pero **(supuesto)** que `delete()` de una fila inexistente no lanza error, y eso hay que comprobarlo; si se confirma que no lanza, esa alternativa daría `204` a ambos borrados y rompería la segunda mitad de CA-11. Por eso se prefiere la atómica.

**4. Auth antes que existencia.**
La ruta va dentro del grupo con `middleware.auth()`, así que el `401` precede al `404` sin código adicional. Es lo que fija el scenario «Sin sesión no se distingue si la tarea existe»: no se revela qué identificadores existen a quien no tiene sesión.

**5. Sin permisos por responsable.**
No se compara `task.assigneeId` con el usuario autenticado. Es CA-3 y es la misma postura que `TaskStatusesController`. Que el responsable de una tarea sea además lo que se mostraba en ella no influye en poder borrarla.

**6. Tests en `backend/tests/functional/tasks/delete.spec.ts`.**
Japa, suite `functional`, con `group.each.setup(() => testUtils.db().withGlobalTransaction())`, como `assignee.spec.ts`. Es imprescindible: las suites functional comparten `db.sqlite3` con el servidor de desarrollo, y un test que borra sin transacción destruiría datos reales de desarrollo. Cada scenario del spec es un test, y cada test aserta todo lo observable: código, cuerpo vacío y estado resultante (consulta posterior por los tres caminos).

**7. Documentación en el mismo commit.**
Decoradores `@ApiOperation` y `@ApiResponse` (204, 401, 404) en `destroy`; fila nueva en las tablas «Endpoints» y «Reglas de negocio» de `docs/capabilities/tasks/README.md`; y el diff regenerado de `.adonisjs/`, que se commitea por la regla del CLAUDE.md. No hace falta un esquema nuevo en `app/openapi/schemas.ts`: el `204` no tiene tipo y el `404`/`401` reutilizan `ErrorResponse`.

## Risks / Trade-offs

- **[El borrado destruye datos sin recuperación]** → Es el comportamiento pedido (CA-8). Se mitiga a nivel de producto con la confirmación de la interfaz, que llega en otro change, y aquí con tests aislados por transacción. Hasta que ese change llegue, la API permite borrar sin confirmar: se asume porque la API no es lo que usa una persona de forma directa. Debe quedar dicho en el README.
- **[Registro abierto × borrado irreversible (PA-10)]** → Cualquier cuenta registrada puede borrar cualquier tarea. Es una decisión del PRD declarada fuera de alcance; no se mitiga aquí.
- **[Tests contra la BD de desarrollo]** → `withGlobalTransaction()` en cada grupo; ningún test de borrado vive fuera de uno.
- **[`.adonisjs/` obsoleto tras tocar rutas y controladores]** → Se regenera arrancando los tests o el servidor, y se commitea el diff junto con el cambio.
- **[Identificador no numérico]** → **(supuesto)** que `findOrFail`/`where id` con `abc` produce `404` como en las demás rutas; no se ha comprobado y no hay scenario propio, porque no forma parte de la historia.

## Migration Plan

Sin migraciones ni datos que mover. Despliegue: el código nuevo añade una ruta. Reversión: quitar la ruta y el handler; las tareas ya borradas no se recuperan, por definición.
