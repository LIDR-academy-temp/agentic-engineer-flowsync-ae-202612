# Índices

Una entrada por índice no trivial (no las claves primarias ni las únicas). Los planes completos
están en [`medidas/`](medidas/). Se añaden con la skill `db-optimizar-consulta`.

## `tasks_open_assignee_due_date_index`

```sql
CREATE INDEX CONCURRENTLY tasks_open_assignee_due_date_index
ON tasks (assignee_id, due_date) INCLUDE (id)
WHERE deleted_at IS NULL AND status <> 'done'
```

- **Migración:** `backend/database/migrations/1797273445369_alter_tasks_table.ts`
- **Motivo:** las consultas de vencidas leían la tabla entera para quedarse con una parte pequeña.
  `assignee_id` va primero por ser igualdad y `due_date` después por ser rango; parcial porque ambas
  repiten la condición; `INCLUDE (id)` para contar sin leer la tabla.
- **Consultas:** vencidas por responsable (`backend/database/queries/tareas_vencidas_por_responsable.sql`)
  y vencidas de una persona.

| Consulta | | Plan sobre `tasks` | Buffers | Tiempo |
|---|---|---|---|---|
| General | antes | `Parallel Seq Scan`, 2 workers | 5.079 | 18,6 ms |
| General | después | `Index Only Scan`, 0 heap fetches | 360 | 4,7 ms |
| Una persona | antes | `Parallel Seq Scan` + `Gather Merge` | 5.149 | 13,1 ms |
| Una persona | después | `Bitmap Index Scan` + `Bitmap Heap Scan` + `Sort` | 99 | 0,6 ms |

Medido con unas 500.000 tareas y la caché caliente, una ejecución guardada por caso: los tiempos
son orientativos, los buffers son la comparación estable.

- **Coste:** 2.232 kB (la tabla, 40 MB). Cada tarea abierta nueva añade una entrada; cambiar
  responsable, fecha, estado o `deleted_at` ya no puede ser una actualización HOT. El coste en
  escrituras no se ha medido.
- **Límites:** no cubre la cascada de `tasks.assignee_id` ([AUD-08](auditoria-esquema.md#aud-08)).
  El `Index Only Scan` depende de que `VACUUM` esté al día.
- **Estimación previa:** esperaba evitar el `Sort` en la consulta de una persona; no ocurrió, el
  planificador eligió un recorrido por mapa de bits.
