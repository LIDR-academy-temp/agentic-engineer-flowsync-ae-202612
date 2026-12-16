## REMOVED Requirements

### Requirement: La lista no lleva el vencimiento

**Reason**: La lista pasa a poder informar de qué tareas están vencidas.
**Migration**: Sin `today` la respuesta no cambia; con `today` llega además `overdue`.

## ADDED Requirements

### Requirement: La lista informa de las vencidas solo si se indica el día

El sistema SHALL incluir en cada tarea de `GET /api/v1/tasks` el booleano `overdue`, resuelto contra el `today` de la petición con la regla de «Cuándo una tarea está vencida», si y solo si la petición indica ese día. Sin `today` la lista NO SHALL incluir `overdue`. Un `today` vacío, mal formado o imposible SHALL responder `422`. La lista NO SHALL incluir la fecha de vencimiento en ningún caso.

#### Scenario: Con día de referencia

- **WHEN** se solicita la lista con `today=2026-08-13`, con tareas abiertas de fecha anterior (una pendiente y otra en curso), igual, posterior y sin fecha
- **THEN** cada tarea trae `overdue`, a `true` solo las de fecha anterior

#### Scenario: Una hecha no está vencida

- **WHEN** se solicita la lista con `status=done` y `today`, con una tarea hecha de fecha anterior
- **THEN** llega con `overdue` a `false`

#### Scenario: Sin día de referencia

- **WHEN** se solicita la lista sin `today`
- **THEN** la respuesta es `200` y cada tarea trae exactamente los datos de siempre, sin `overdue`

#### Scenario: La lista calla la fecha

- **WHEN** se solicita la lista con `today` en un espacio con tareas con fecha
- **THEN** cada tarea trae los datos de siempre y `overdue`, sin ninguna fecha de vencimiento

#### Scenario: Día de referencia que no vale

- **WHEN** se solicita la lista con un `today` vacío, mal formado o imposible
- **THEN** la respuesta es `422` con un error sobre `today`, y no se devuelve ninguna tarea
