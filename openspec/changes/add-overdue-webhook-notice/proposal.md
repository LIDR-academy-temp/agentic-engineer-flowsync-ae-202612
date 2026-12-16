## Why

Se pide un aviso diario, por responsable, con sus tareas vencidas, enviado a un webhook.

## What Changes

- Un job programado a las 08:00 `Europe/Madrid` encola un envío por responsable con vencidas.
- Cada envío es un `POST` a `OVERDUE_WEBHOOK_URL`.

## Capabilities

### New Capabilities

- `overdue-notices`: aviso diario de tareas vencidas.

## Impact

Dependencia `@adonisjs/queue`, tablas de cola, un proceso worker y una variable de entorno. Contradice las exclusiones de notificaciones del PRD (ver ADR 0005). Nombres y títulos salen de FlowSync hacia el webhook.
