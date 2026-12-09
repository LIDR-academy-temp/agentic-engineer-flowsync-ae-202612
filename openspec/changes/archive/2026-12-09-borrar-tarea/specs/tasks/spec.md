# Spec Delta

## ADDED Requirements

### Requirement: Borrado de cualquier tarea

El sistema SHALL borrar una tarea cuando se envíe `DELETE /api/v1/tasks/:id` con una sesión válida, y SHALL responder `204` sin cuerpo. Cualquier cuenta con sesión SHALL poder borrar cualquier tarea, sea o no la responsable, sin ningún permiso especial. Tras el borrado, la tarea NO SHALL aparecer en la lista de ninguna cuenta.

#### Scenario: Borrar una tarea existente

- **GIVEN** una tarea existente y una cuenta con un token válido
- **WHEN** se envía `DELETE /api/v1/tasks/:id` sobre esa tarea
- **THEN** la respuesta es `204` sin cuerpo y la tarea deja de aparecer en `GET /api/v1/tasks`

#### Scenario: La tarea desaparece para todo el equipo

- **GIVEN** que una cuenta ha borrado una tarea
- **WHEN** otra cuenta distinta solicita la lista, en cualquier alcance
- **THEN** esa tarea tampoco está en la lista de la segunda cuenta

#### Scenario: Borrar una tarea ajena

- **GIVEN** una tarea que creó y lleva otra cuenta distinta
- **WHEN** se envía `DELETE /api/v1/tasks/:id` con un token válido
- **THEN** la respuesta es `204` y la tarea se borra, sin ningún permiso especial

#### Scenario: Se puede borrar en cualquier estado

- **GIVEN** tres tareas, una en `pending`, otra en `in_progress` y otra en `done`
- **WHEN** se borra cada una con un token válido
- **THEN** en los tres casos la respuesta es `204` y la tarea se borra

### Requirement: El borrado no tiene vuelta atrás

El sistema SHALL destruir la tarea al borrarla, sin dejar papelera ni ninguna operación que la recupere, de modo que ningún identificador que haya sido borrado vuelva a servir para consultar ni modificar nada. El sistema NO SHALL confundir el borrado con marcar una tarea como `done`: esa tarea sigue existiendo y es consultable, y la borrada no.

#### Scenario: Una tarea borrada ya no se alcanza

- **GIVEN** una tarea que se ha borrado
- **WHEN** se solicita `GET /api/v1/tasks/:id`, `PATCH /api/v1/tasks/:id/status` o `PUT /api/v1/tasks/:id/due-date` con su identificador
- **THEN** las tres respuestas son `404`

#### Scenario: No existe ninguna forma de recuperarla

- **GIVEN** que se ha borrado una tarea
- **WHEN** se recorre la API entera en busca de una operación que la recupere
- **THEN** no existe ninguna

#### Scenario: Borrar no es marcar como hecha

- **GIVEN** una tarea marcada como `done` y otra tarea borrada
- **WHEN** se consulta cada una, por la lista acotada por `done` y por `GET /api/v1/tasks/:id`
- **THEN** la hecha sigue siendo consultable por los dos caminos y la borrada no aparece en ninguno

### Requirement: Borrar exige sesión iniciada

El sistema SHALL exigir sesión iniciada en `DELETE /api/v1/tasks/:id`, igual que el resto de rutas de tareas, y SHALL responder `401` sin borrar nada cuando falte el token o no sea válido. La comprobación de la sesión SHALL ir antes que la búsqueda de la tarea.

#### Scenario: Sin token

- **GIVEN** una tarea existente
- **WHEN** se envía `DELETE /api/v1/tasks/:id` sin cabecera `Authorization`
- **THEN** la respuesta es `401` y la tarea sigue existiendo

#### Scenario: Token no válido

- **GIVEN** una tarea existente
- **WHEN** se envía `DELETE /api/v1/tasks/:id` con un token que no es válido
- **THEN** la respuesta es `401` y la tarea sigue existiendo

#### Scenario: Sin sesión no se distingue si la tarea existe

- **GIVEN** un identificador que no corresponde a ninguna tarea
- **WHEN** se envía `DELETE /api/v1/tasks/:id` sin token
- **THEN** la respuesta es `401`, igual que si la tarea existiera, y no `404`

### Requirement: Borrar lo que ya no existe no es un fallo del sistema

El sistema SHALL responder `404` a `DELETE /api/v1/tasks/:id` cuando ninguna tarea tenga ese identificador, con la misma forma de error que el resto de rutas de tareas, y NO SHALL responderlo como un error del servidor. Borrar dos veces la misma tarea SHALL dar `204` la primera vez y `404` la segunda.

#### Scenario: Identificador que no corresponde a ninguna tarea

- **GIVEN** una cuenta con un token válido y un identificador que no corresponde a ninguna tarea
- **WHEN** se envía `DELETE /api/v1/tasks/:id`
- **THEN** la respuesta es `404` y no cambia ninguna otra tarea

#### Scenario: Otra persona ya la había borrado

- **GIVEN** una tarea que una cuenta acaba de borrar y que otra cuenta tenía a la vista
- **WHEN** la segunda cuenta intenta borrarla después
- **THEN** la primera recibió `204`, la segunda recibe `404`, y la segunda respuesta no es un `5xx`
