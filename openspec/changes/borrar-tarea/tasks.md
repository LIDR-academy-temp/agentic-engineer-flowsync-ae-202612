# Tasks

Los tests van en `backend/tests/functional/tasks/delete.spec.ts`, aislados con `testUtils.db().withGlobalTransaction()` en `group.each.setup`, con un test por scenario y el requisito citado en la cabecera de cada grupo.

## 1. Borrar una tarea

- [x] 1.1 Declarar `router.delete(':id', [controllers.Tasks, 'destroy'])` dentro del grupo de tareas de `backend/start/routes.ts` (decisión 5 del diseño) y verificar con `node ace list:routes` que aparece bajo `/api/v1/tasks/:id` con el middleware `auth`
- [x] 1.2 Añadir `TasksController.destroy`: busca la tarea con `findOrFail`, la borra y responde `204` sin cuerpo y sin `serialize()` (decisiones 2, 3 y 4); verificar con `npm run typecheck`
- [x] 1.3 Anotar `destroy` con `@ApiOperation` y con `@ApiResponse` para `204`, `401` y `404`, reutilizando `ErrorResponse` de `app/openapi/schemas.ts`; verificar que `/api.json` describe la operación `DELETE /api/v1/tasks/{id}` con esas tres respuestas
- [x] 1.4 Arrancar el servidor o la suite para regenerar `.adonisjs/` y verificar con `git diff backend/.adonisjs` que el registro incluye la ruta nueva
- [x] 1.5 Escribir los tests del requisito *Borrado de cualquier tarea* (borrar, desaparece para otra cuenta, tarea ajena, no toca las demás) y verificar que pasan con `node ace test --files=delete`
- [x] 1.6 Añadir `DELETE /tasks/:id` a la tabla de endpoints de `docs/capabilities/tasks/README.md`, mencionarlo en «El contrato, servido» y añadir la fila *Borrar cualquier tarea* a la tabla de reglas con el enlace a su requisito; verificar que los enlaces apuntan a anclas existentes de la spec

## 2. El borrado es definitivo

- [x] 2.1 Escribir los tests del requisito *El borrado es definitivo*: `GET /tasks/:id` da `404` tras borrar; la tarea borrada no aparece en la lista sin acotar ni acotada por ninguno de los tres estados; una tarea en `done` sí aparece acotando por `done`. Verificar que pasan con `node ace test --files=delete`
- [x] 2.2 Comprobar con `node ace list:routes` que no existe ninguna ruta para recuperar ni para listar tareas borradas (scenario *No hay papelera*) y dejarlo anotado en la cabecera del grupo de tests
- [x] 2.3 Añadir al README la fila *Borrado definitivo*, que apunta al borrado físico de `destroy` y a la ausencia de `deleted_at` (decisión 1), con el enlace a su requisito

## 3. Borrar una tarea que ya no existe

- [x] 3.1 Escribir los tests del requisito *Borrar una tarea que ya no existe*: un segundo `DELETE` sobre la misma tarea y un `DELETE` sobre un identificador que nunca existió responden `404` (no `5xx`) y dejan intactas las demás tareas. Verificar que pasan con `node ace test --files=delete`
- [x] 3.2 Añadir al README la fila *Borrar lo que ya no existe*, que apunta a `findOrFail` en `destroy`, con el enlace a su requisito

## 4. Borrar exige sesión

- [x] 4.1 Escribir el test del scenario *Borrar sin haber entrado*: sin token válido la respuesta es `401` y la tarea sigue existiendo. Verificar que pasa con `node ace test --files=delete`
- [x] 4.2 Actualizar en el README la fila *Sesión obligatoria* para que incluya el borrado

## 5. Comprobación de conjunto

- [x] 5.1 Dejar el backend en verde con `npm run lint`, `npm run typecheck` y `node ace test` completo, y verificar que los tests existentes siguen pasando
- [x] 5.2 Recorrer a mano el flujo contra el servidor real (crear, borrar con `204`, borrar otra vez con `404`, consultar con `404`) y añadir el paso del borrado al recorrido con `curl` del README
- [x] 5.3 Actualizar en el README el recuento de requisitos y scenarios y la frase sobre la cobertura de tests, y verificar que `openspec validate borrar-tarea --strict` pasa
