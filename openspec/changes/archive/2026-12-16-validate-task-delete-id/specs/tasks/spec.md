## MODIFIED Requirements

### Requirement: Borrar una tarea la manda a la papelera

El sistema SHALL mandar una tarea a la papelera cuando se envíe `DELETE /api/v1/tasks/:id`, y SHALL responder `200` con la tarea tal y como queda en la papelera, incluido el instante en que se borró. Cualquier cuenta con sesión SHALL poder borrar cualquier tarea, sea o no la responsable. Borrar NO SHALL quitar la tarea del sistema, NO SHALL cambiar su responsable ni su estado, y NO SHALL pedir ningún dato más que el identificador: la confirmación es un gesto de la interfaz y esta operación es lo que ocurre cuando ya se ha confirmado.

#### Scenario: Borrar una tarea

- **WHEN** se envía `DELETE /api/v1/tasks/:id` sobre una tarea viva, con un token válido
- **THEN** la respuesta es `200` con la tarea y su `deletedAt`, y la tarea deja de salir en la lista

#### Scenario: Se puede borrar una tarea ajena

- **WHEN** una cuenta borra una tarea cuyo responsable es otra cuenta
- **THEN** la tarea se borra, sin permiso especial, y sigue figurando a nombre de su responsable

#### Scenario: Desaparece para todo el equipo

- **WHEN** una cuenta borra una tarea y otra cuenta solicita después la lista
- **THEN** la tarea tampoco está para la segunda

#### Scenario: Borrar no es quitar la tarea

- **WHEN** se borra una tarea
- **THEN** sigue existiendo en la papelera con su título, estado y responsable, y no hay ninguna operación que la quite del sistema

#### Scenario: Borrar dos veces no es un error nuevo

- **WHEN** una cuenta intenta borrar una tarea que otra cuenta ya ha mandado a la papelera
- **THEN** la respuesta es `404`, igual que la de cualquier tarea que no existe, y no un error del sistema; la tarea sigue una sola vez en la papelera, con la fecha del primer borrado

#### Scenario: Borrar sin haber entrado

- **WHEN** se envía `DELETE /api/v1/tasks/:id` sin cabecera `Authorization` válida
- **THEN** la respuesta es `401` y no se borra nada

#### Scenario: Identificador que no es un número

- **WHEN** se envía `DELETE /api/v1/tasks/abc`, o con cualquier otro `id` que no sea un entero entre 1 y 2147483647, con un token válido
- **THEN** la respuesta es `422` con un error sobre el campo `id`, sin ningún detalle interno del sistema, y no se borra nada
