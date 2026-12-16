## Why

`DELETE /api/v1/tasks/abc` responde `500` con la consulta SQL en el cuerpo (T1, criterio 4).

## What Changes

- `DELETE /api/v1/tasks/:id` responde `422` sobre el campo `id` cuando no es un identificador válido.

## Capabilities

### Modified Capabilities

- `tasks`: borrar valida el identificador.

## Impact

Validador, `TasksController.destroy`, OpenAPI y README. Sin migración. El resto de rutas con `:id` no cambian.
