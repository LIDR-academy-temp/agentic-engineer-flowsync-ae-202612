# Capability: `overdue-notices`

El aviso diario, por webhook, de las tareas vencidas de cada responsable.

> **Dónde está la verdad.** Los requisitos están en la delta del change
> [`add-overdue-webhook-notice`](../../../openspec/changes/add-overdue-webhook-notice/specs/overdue-notices/spec.md),
> todavía sin archivar, y las decisiones en su
> [`design.md`](../../../openspec/changes/add-overdue-webhook-notice/design.md). Este README no los repite.

No añade rutas a la API.

## Requisitos y dónde están

| Requisito | Implementación |
|---|---|
| [Cada día se encola un aviso por responsable con tareas vencidas](../../../openspec/changes/add-overdue-webhook-notice/specs/overdue-notices/spec.md) | [`start/scheduler.ts`](../../../backend/start/scheduler.ts) y [`enqueue_overdue_notices.ts`](../../../backend/app/jobs/enqueue_overdue_notices.ts) |
| [El envío llega al webhook con reintentos e idempotencia](../../../openspec/changes/add-overdue-webhook-notice/specs/overdue-notices/spec.md) | [`send_overdue_notice.ts`](../../../backend/app/jobs/send_overdue_notice.ts) |

Qué tareas están vencidas lo decide `Task.isOverdueOn()`; los dos jobs las leen con `Task.overdueOn()`
([`task.ts`](../../../backend/app/models/task.ts)). La cola se configura en
[`config/queue.ts`](../../../backend/config/queue.ts) y usa la base de datos.

## Cómo arrancarlo

1. Aplicar la migración de las tablas de cola (`make migrate`). Sin ellas, el servidor web no arranca,
   porque al hacerlo registra la programación.
2. En `backend/.env`, `OVERDUE_WEBHOOK_URL`. Sin ella no se encola nada.
3. Desde la raíz, el receptor de prueba: `node scripts-s4/receptor.mjs` (escucha en
   `http://localhost:4000`, responde 204 y escribe cada petición con su clave de idempotencia).
4. Desde `backend/`, el servidor (`npm run dev`), que registra la programación.
5. Desde `backend/`, el worker: `node ace queue:work`. Es quien lanza la programación y hace los envíos.

`node ace queue:scheduler:list` muestra la programación registrada. El envío sale a las 08:00 de
`Europe/Madrid`; no hay un comando propio para forzarlo.

## A tener en cuenta

- La entrega es «al menos una vez»: descartar repetidos por `Idempotency-Key` le toca al receptor. La
  cola no admite dos envíos iguales mientras uno sigue en ella, pero al terminar lo borra.
- Un envío que agota los reintentos se descarta; queda solo en el log del worker.

## Pruebas

[`backend/tests/functional/overdue-notices/`](../../../backend/tests/functional/overdue-notices/), un test
por scenario. Usan una cola de mentira y un webhook local: no cubren el worker ni las tablas de cola.
