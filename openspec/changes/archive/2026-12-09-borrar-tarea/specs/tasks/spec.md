## ADDED Requirements

### Requirement: Borrado de cualquier tarea

El sistema SHALL borrar una tarea al recibir `DELETE /api/v1/tasks/:id`, respondiendo `204` sin cuerpo, y SHALL permitirlo a cualquier cuenta con sesión, sea o no la responsable de esa tarea. Borrar una tarea NO SHALL afectar a ninguna otra.

#### Scenario: Borrar una tarea

- **GIVEN** que existe una tarea
- **WHEN** se envía `DELETE /api/v1/tasks/:id` con un token válido
- **THEN** la respuesta es `204` sin cuerpo
- **AND** la tarea ya no aparece en `GET /api/v1/tasks`

#### Scenario: Desaparece para todo el equipo

- **GIVEN** que una cuenta ha borrado una tarea
- **WHEN** otra cuenta solicita `GET /api/v1/tasks`
- **THEN** esa tarea tampoco aparece en su lista

#### Scenario: Borrar una tarea de otra persona

- **GIVEN** que existe una tarea cuyo responsable es otra cuenta
- **WHEN** se envía `DELETE /api/v1/tasks/:id` con un token válido
- **THEN** la respuesta es `204` y la tarea se borra igual que una propia, sin exigir ningún permiso adicional

#### Scenario: Borrar no toca las demás tareas

- **GIVEN** que existen varias tareas
- **WHEN** se borra una de ellas
- **THEN** las demás siguen existiendo con el mismo título, responsable, estado y fecha que tenían

### Requirement: El borrado es definitivo

El sistema SHALL tratar una tarea borrada como inexistente: NO SHALL devolverla en ninguna lista ni en la consulta suelta, y NO SHALL ofrecer ninguna operación para recuperarla. Borrar SHALL ser un camino distinto de marcar la tarea como `done`, que la saca de la vista por defecto pero la conserva.

#### Scenario: Una tarea borrada no se puede consultar

- **GIVEN** que se ha borrado una tarea
- **WHEN** se solicita `GET /api/v1/tasks/:id` con el identificador de esa tarea
- **THEN** la respuesta es `404`

#### Scenario: No hay papelera

- **GIVEN** que se ha borrado una tarea
- **WHEN** se recorre la API entera en busca de una operación para recuperarla o para listar tareas borradas
- **THEN** no existe ninguna

#### Scenario: Borrar no es marcar como hecha

- **GIVEN** que una tarea se ha marcado como `done` y otra se ha borrado
- **WHEN** se solicita `GET /api/v1/tasks?status=done`
- **THEN** aparece la tarea hecha
- **AND** la tarea borrada no aparece en esa lista ni en ninguna otra

### Requirement: Borrar una tarea que ya no existe

El sistema SHALL responder `404` cuando se pida borrar una tarea que no existe —porque nunca existió o porque ya se borró—, como respuesta esperada y no como un fallo del servidor, y NO SHALL cambiar nada en el espacio.

#### Scenario: Borrar dos veces

- **GIVEN** que otra cuenta ya ha borrado una tarea
- **WHEN** se envía `DELETE /api/v1/tasks/:id` con el identificador de esa tarea
- **THEN** la respuesta es `404`, no un `5xx`
- **AND** el resto de las tareas del espacio sigue igual

#### Scenario: Identificador que no corresponde a ninguna tarea

- **GIVEN** que no existe ninguna tarea con un identificador dado
- **WHEN** se envía `DELETE /api/v1/tasks/:id` con ese identificador
- **THEN** la respuesta es `404` y nada cambia en el espacio

## MODIFIED Requirements

### Requirement: Las tareas exigen sesión

El sistema SHALL exigir un token de acceso válido para listar, crear, cambiar el estado y borrar tareas, respondiendo `401` cuando falte o no sea válido, sin devolver ninguna tarea ni ejecutar la operación.

#### Scenario: Listar sin haber entrado

- **WHEN** se solicita `GET /api/v1/tasks` sin cabecera `Authorization`
- **THEN** la respuesta es `401` y no se devuelve ninguna tarea

#### Scenario: Escribir sin haber entrado

- **WHEN** se intenta crear una tarea o cambiar un estado sin token válido
- **THEN** la respuesta es `401` y nada cambia en el espacio

#### Scenario: Borrar sin haber entrado

- **GIVEN** que existe una tarea
- **WHEN** se envía `DELETE /api/v1/tasks/:id` sin cabecera `Authorization` válida
- **THEN** la respuesta es `401`
- **AND** la tarea sigue existiendo

#### Scenario: Ver la lista no pide nada más que la sesión

- **WHEN** cualquier cuenta registrada solicita la lista
- **THEN** la recibe entera, sin contenido reservado a ningún rol ni permiso especial
