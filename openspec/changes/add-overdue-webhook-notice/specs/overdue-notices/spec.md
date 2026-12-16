## ADDED Requirements

### Requirement: Cada día se encola un aviso por responsable con tareas vencidas

El sistema SHALL encolar, una vez al día a las 08:00 de `Europe/Madrid`, un envío por cada responsable que tenga alguna tarea vencida ese día en `Europe/Madrid`. Vencida significa lo mismo que en la capability `tasks`; las tareas borradas NO SHALL contar. Sin webhook configurado el sistema NO SHALL encolar nada.

#### Scenario: Un envío por responsable

- **WHEN** toca avisar y dos personas tienen tareas vencidas, una de ellas dos
- **THEN** se encolan exactamente dos envíos, uno por persona

#### Scenario: Sin vencidas no hay aviso

- **WHEN** una persona solo tiene tareas sin fecha, con fecha de hoy o futura
- **THEN** no se encola ningún envío para ella

#### Scenario: Hechas y borradas no cuentan

- **WHEN** las únicas tareas con fecha pasada de una persona están hechas o en la papelera
- **THEN** no se encola ningún envío para ella

#### Scenario: El día es el de Madrid

- **WHEN** son las 23:30 UTC del `2026-08-12` y una tarea pendiente vence el `2026-08-12`
- **THEN** se encola el envío con día `2026-08-13`

#### Scenario: Sin webhook no se encola

- **WHEN** toca avisar y no hay webhook configurado
- **THEN** no se encola ningún envío

#### Scenario: Programación diaria

- **WHEN** se registra la programación
- **THEN** queda una sola programación diaria a las 08:00 de `Europe/Madrid`

### Requirement: El envío llega al webhook con reintentos e idempotencia

El sistema SHALL enviar por `POST` en JSON `{ date, assignee: { id, fullName }, tasks: [{ id, title, dueDate }] }` con las tareas vencidas de esa persona ese día, sin su email, con la cabecera `Idempotency-Key: overdue-<id>-<AAAA-MM-DD>`. SHALL esperar la respuesta 5 segundos como máximo, SHALL tratar como fallo toda respuesta que no sea 2xx, y SHALL reintentar un fallo 3 veces con esperas de 30, 60 y 120 segundos.

#### Scenario: Contenido del envío

- **WHEN** se envía el aviso de una persona con tareas vencidas y otras que no lo están
- **THEN** el webhook recibe solo las vencidas suyas, sin su email, con la cabecera de idempotencia

#### Scenario: Clave por responsable y día

- **WHEN** el mismo aviso se envía dos veces, y otro de otro día u otra persona
- **THEN** los dos primeros llevan la misma clave y los demás una distinta

#### Scenario: Ya no quedan vencidas

- **WHEN** entre encolar y enviar la persona se queda sin tareas vencidas
- **THEN** el webhook no recibe nada

#### Scenario: El webhook responde con error

- **WHEN** el webhook responde `500`
- **THEN** el envío falla

#### Scenario: El webhook no responde

- **WHEN** el webhook no responde
- **THEN** el envío falla a los 5 segundos

#### Scenario: Reintentos con espera creciente

- **WHEN** un envío falla
- **THEN** se reintenta como máximo 3 veces, esperando 30, 60 y 120 segundos
