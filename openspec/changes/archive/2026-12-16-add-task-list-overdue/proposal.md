## Why

Se quiere saber desde `GET /api/v1/tasks` qué tareas están vencidas sin abrirlas una a una. Hoy la spec lo prohíbe.

## What Changes

- `GET /api/v1/tasks` acepta `today=AAAA-MM-DD`, opcional.
- Con `today`, cada tarea lleva el booleano `overdue`. Sin él, la respuesta no cambia.
- La lista sigue sin llevar la fecha de vencimiento.

## Capabilities

### Modified Capabilities

- `tasks`: la lista puede informar de la condición de vencida.

## Impact

Validador, transformer y controlador de la lista, OpenAPI y README. Sin migración ni cambios en la interfaz. RF-15, E3 CA-7 y FS-118 CA-11 piden que la lista no muestre marcas de vencimiento: la pantalla lo sigue cumpliendo, pero la API pasa a ofrecer el dato.
