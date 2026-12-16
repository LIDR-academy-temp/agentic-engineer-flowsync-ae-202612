# 0005. Aviso diario de vencidas a un webhook

- Estado: Propuesto
- Fecha: 2026-12-16

## Contexto y problema

Se pide avisar cada día, por responsable, de sus tareas vencidas. El PRD excluye las notificaciones (`docs/prd/alcance-mvp.md`, «NO-alcance») y R-3 de `docs/prd/flowsync-mvp.md` dice que el producto no delega nada fuera.

## Opciones

1. No avisar: la señal espera dentro del producto, como dice el PRD.
2. Enviar a un webhook desde una cola sobre PostgreSQL.

## Decisión

La opción 2, a petición expresa. Se usa `@adonisjs/queue` 0.6.x con el driver de base de datos.

## Consecuencias

Positivas: el aviso llega sin abrir FlowSync y se reintenta si el destino falla.

Negativas: interrumpe, que es lo que el PRD quería evitar; nombres y títulos salen del proyecto; hace falta un proceso worker.

## Cuándo reemplazarlo

Si el producto mantiene la exclusión de notificaciones: se quitan los jobs, las tablas de cola y la variable.
