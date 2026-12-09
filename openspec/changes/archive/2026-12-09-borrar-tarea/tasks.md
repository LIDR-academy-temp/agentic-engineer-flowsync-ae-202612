# Tasks

## 1. Borrado de una tarea en la API

- [x] 1.1 Escribir `backend/tests/functional/tasks/delete.spec.ts` (Japa, suite `functional`, `group.each.setup(() => testUtils.db().withGlobalTransaction())`) con un test por scenario de `specs/tasks/spec.md`: borrar una existente, desaparece para otra cuenta, tarea ajena, borrar en los tres estados, tarea borrada → `404` en `GET :id`, `PATCH :id/status` y `PUT :id/due-date`, hecha frente a borrada, sin token, token no válido, `401` antes que `404`, id inexistente y doble borrado (`204` y luego `404`, nunca `5xx`). Verificar con `node ace test functional --files=delete` que **fallan** (RED) y que fallan por el motivo esperado.
- [x] 1.2 Comprobar en los `.d.ts` reales de `backend/node_modules/@adonisjs/` la firma de `response.noContent()`, qué devuelve el borrado por consulta de Lucid (filas afectadas) y cómo lanzar el mismo `404` que produce `findOrFail`. Verificar anotando el resultado en el comentario del handler.
- [x] 1.3 Añadir `DELETE tasks/:id` al grupo con `middleware.auth()` de `backend/start/routes.ts` y el método `destroy` a `TasksController`, con `@ApiOperation` y `@ApiResponse` para `204`, `401` y `404`, y un comentario que diga por qué el borrado es físico y atómico. Verificar con `node ace test functional --files=delete` en verde (GREEN) y con `node ace list:routes` mostrando la ruta nueva.
- [x] 1.4 Verificar que la suite entera sigue en verde, para que ninguna ruta existente de tarea cambie por el camino: `node ace test` completo.

## 2. Documentación de la capability

- [x] 2.1 Añadir la fila `DELETE /tasks/:id` a la tabla «Endpoints» de `docs/capabilities/tasks/README.md` (entrada, controlador, `204`) y las filas de «Reglas de negocio» que apunten a los requisitos nuevos de `openspec/specs/tasks/spec.md`. Dejar escrito que la confirmación no la exige la API. Verificar que cada enlace relativo del README abre el fichero y la sección que dice.
- [x] 2.2 Confirmar que el documento OpenAPI servido incluye la operación nueva con sus tres respuestas, arrancando el servidor y abriendo `/api.json`, y commitear el diff regenerado de `.adonisjs/`. Verificar con `git diff --stat -- backend/.adonisjs` que solo cambia lo que la ruta y el controlador nuevos explican.

## 3. Cierre y comprobaciones de integración

- [x] 3.1 Ejecutar `npm run typecheck` y `npm run lint` en `backend/` y verificar que pasan sin errores nuevos.
- [x] 3.2 Comprobar a mano contra el servidor real, con una cuenta de prueba: `DELETE` de una tarea creada para ello → `204`, el mismo `DELETE` otra vez → `404`, sin token → `401`. Verificar además que el número de filas de `tasks` de desarrollo, previo a la prueba, no cambió salvo por la tarea creada y borrada.
- [x] 3.3 Pasar la skill `check` del proyecto y verificar que termina sin avisos.

## Workflow follow-up

- Cerrar cada petición con la skill `/commit` (rama de trabajo, nunca `main` ni `sN/*`).
- Al terminar la unidad de trabajo: `gh pr create` con la descripción completa de los cambios, y después el pase del subagente `adversarial-reviewer` sobre ese PR.
- La interfaz (botón en la pantalla de la tarea, confirmación y mensaje «ya no existe») va en un change aparte.
