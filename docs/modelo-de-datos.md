# Modelo de datos

```mermaid
erDiagram
    users ||--o{ tasks : "es responsable de"
    users ||--o{ auth_access_tokens : "tiene"

    users {
        integer id PK
        varchar(255) full_name "nulable"
        varchar(254) email UK
        varchar(255) password
        timestamptz created_at
        timestamptz updated_at "nulable"
    }

    auth_access_tokens {
        integer id PK
        integer tokenable_id FK "users.id, ON DELETE CASCADE"
        varchar(255) type
        varchar(255) name "nulable"
        varchar(255) hash
        text abilities
        timestamptz created_at "nulable"
        timestamptz updated_at "nulable"
        timestamptz last_used_at "nulable"
        timestamptz expires_at "nulable"
    }

    tasks {
        integer id PK
        varchar(200) title
        varchar(255) status "default pending"
        integer assignee_id FK "users.id, ON DELETE CASCADE"
        date due_date "nulable"
        timestamptz created_at
        timestamptz updated_at "nulable"
        timestamptz deleted_at "nulable"
    }

    queue_jobs {
        varchar(255) id PK
        varchar(255) queue PK
        text status "CHECK: pending, active, delayed, completed, failed"
        text data
        bigint score "nulable"
        varchar(255) worker_id "nulable"
        bigint acquired_at "nulable"
        bigint execute_at "nulable"
        bigint finished_at "nulable"
        text error "nulable"
        varchar(510) dedup_id "nulable"
        bigint dedup_at "nulable"
        bigint dedup_ttl "nulable"
    }

    queue_schedules {
        varchar(255) id PK
        varchar(50) status "default active"
        varchar(255) name
        text payload
        varchar(255) cron_expression "nulable"
        bigint every_ms "nulable"
        varchar(100) timezone "default UTC"
        timestamptz from_date "nulable"
        timestamptz to_date "nulable"
        integer run_limit "nulable"
        integer run_count "default 0"
        timestamptz next_run_at "nulable"
        timestamptz last_run_at "nulable"
        timestamptz created_at
    }
```

- Toda tarea y todo token pertenecen a un usuario; un usuario puede no tener ninguno.
- `deleted_at`: `NULL` es tarea activa; con valor, está en la papelera ([ADR 0004](adr/0004-borrado-logico-de-tareas.md)).
- Sin `deleted_by` ni tablas nuevas; restaurar es volver `deleted_at` a `NULL`.
- Borrar un usuario sigue eliminando físicamente sus tareas, también las de la papelera.
- Índice parcial `tasks_open_assignee_due_date_index` sobre `(assignee_id, due_date) INCLUDE (id)`, solo tareas abiertas fuera de la papelera ([motivo y medidas](db/indices.md)).
- `queue_jobs` y `queue_schedules` — **PENDIENTE DE MIGRACION** (`database/migrations/*_create_queue_tables_table.ts`, escrita y sin aplicar ni probar). Son las tablas de la cola del [aviso de vencidas](capabilities/overdue-notices/README.md). Las define `@adonisjs/queue` (`QueueSchemaService`): no llevan `CHECK` propios ni claves foráneas, y este apartado está tomado del código del paquete (0.6.0), no de la base.
- Además de las claves primarias, el paquete crea en `queue_jobs` índices por `(queue, status, score)`, `(queue, status, execute_at)`, `(queue, status, finished_at)` y `(queue, dedup_id)`, y uno único parcial sobre `(queue, dedup_id)` para los estados `pending` y `delayed`; en `queue_schedules`, uno por `(status, next_run_at)`.
