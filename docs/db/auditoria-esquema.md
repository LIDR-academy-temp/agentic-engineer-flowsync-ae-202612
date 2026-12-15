# Auditoría del esquema

- **Fecha:** 2026-12-14
- **PostgreSQL:** 18.7 (imagen `pgvector/pgvector:pg18`)
- **Alcance:** tablas de `public`, sin `adonis_schema`, `adonis_schema_versions` ni las vistas de `pg_stat_statements`
- **Base:** local y con datos de prueba; lo que dependa de estadísticas de uso no vale para producción

Se actualiza con la skill `db-auditar-esquema`: los ids no cambian ni se reutilizan.
Estados: `abierto` o `resuelto (AAAA-MM-DD)`. La clasificación la decide una persona; la columna
"Propuesta" es solo la del agente.

## Hallazgos

| Id | Estado | Hallazgo | Evidencia | Propuesta | Motivo | Decidida en clase |
|---|---|---|---|---|---|---|
| <a id="aud-01"></a>AUD-01 | abierto | `tasks.status` es `varchar(255)` sin `CHECK`: la base admite cualquier estado | C1, C2 | Corregir | Los tres estados solo los garantiza la aplicación | pendiente |
| <a id="aud-02"></a>AUD-02 | abierto | `users.full_name` es `varchar(255)` y el validador no fija un máximo | C2 | Corregir (en el validador) | Un nombre más largo pasaría la validación y fallaría en la base (no probado) | — |
| <a id="aud-03"></a>AUD-03 | abierto | `users.email` es único distinguiendo mayúsculas | C3 | Corregir | El mismo correo con otras mayúsculas crearía otra cuenta; sin duplicados hoy (D1) | — |
| <a id="aud-04"></a>AUD-04 | abierto | `auth_access_tokens.expires_at` admite `NULL` y los tokens se crean sin caducidad | C2 | Corregir (en la aplicación) | No se pasa `expiresIn`, así que no caducan | — |
| <a id="aud-05"></a>AUD-05 | abierto | `organizations` no tiene relaciones ni unicidad en `name` | C1 | Corregir: quitarla o rehacerla con una migración | Se creó con SQL directo; ninguna migración la define | — |
| <a id="aud-06"></a>AUD-06 | abierto | `tasks` no tiene `deleted_at`, aunque el ADR 0004 (aceptado) lo decide | C2 | Documentar como pendiente | El borrado físico cumple la spec viva, no el ADR; requiere un change | — |
| <a id="aud-07"></a>AUD-07 | abierto | `tasks.title` y `organizations.name` admiten cadena vacía | C1 | `title`: corregir con AUD-01; `name`: según AUD-05 | El validador lo impide en `title`, la base no | — |
| <a id="aud-08"></a>AUD-08 | abierto | La clave foránea `tasks.assignee_id` no tiene índice | C4 | Documentar | Sin volumen para medir; revisar al filtrar por responsable. 2026-12-14: con volumen se creó [`tasks_open_assignee_due_date_index`](indices.md), parcial (solo abiertas fuera de la papelera): **no cubre la cascada de la clave foránea**, que necesita todas las tareas del usuario. Sigue abierto | pendiente |
| <a id="aud-09"></a>AUD-09 | abierto | Borrar un usuario borra sus tareas (`ON DELETE CASCADE`) | C1 | Documentar | El ADR 0004 ya lo recoge y el producto no borra usuarios | — |
| <a id="aud-10"></a>AUD-10 | abierto | `updated_at` admite `NULL` en las cuatro tablas, y `created_at` en los tokens | C2 | Documentar | La base no los rellena sola; hay filas de prueba con `updated_at` vacío | — |
| <a id="aud-11"></a>AUD-11 | abierto | El rol del agente lee correos, nombres, hashes de contraseñas y de tokens | C6 | Documentar | Aceptable solo con datos de desarrollo | pendiente |
| <a id="aud-12"></a>AUD-12 | abierto | Índices con `idx_scan = 0` | C5 | Descartar | Son claves primarias o únicas, y las estadísticas locales no indican el uso real | — |
| <a id="aud-13"></a>AUD-13 | abierto | La clave foránea `auth_access_tokens.tokenable_id` no tiene índice | C4 | Documentar | Sin volumen para medir; revisar al borrar cuentas | — |

**Revisado sin hallazgos:** las cuatro tablas tienen clave primaria (C1); no hay índices duplicados
(C7); los instantes son `timestamptz` y `due_date` es `date` (C2); `full_name` nulo es intencionado;
los nombres son coherentes (C1, C2).

## Consultas de evidencia

Resultados recortados a las filas relevantes. Para repetirlas a mano:
[`scripts/db/auditoria-evidencias.sql`](../../scripts/db/auditoria-evidencias.sql).

### C1. Restricciones

```sql
SELECT conrelid::regclass::text AS t, conname, contype, pg_get_constraintdef(oid) AS def, convalidated
FROM pg_constraint
WHERE connamespace='public'::regnamespace AND conrelid<>0
  AND conrelid::regclass::text NOT LIKE 'adonis_schema%'
ORDER BY 1,3,2
```

```
PK:     auth_access_tokens(id), organizations(id), tasks(id), users(id)
FK:     auth_access_tokens.tokenable_id -> users(id) ON DELETE CASCADE
        tasks.assignee_id               -> users(id) ON DELETE CASCADE
UNIQUE: users(email)
CHECK:  ninguna (contype solo da p, f, u y n)
```

### C2. Columnas

```sql
SELECT table_name, column_name, data_type, character_maximum_length AS len, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema='public' AND table_name NOT IN ('adonis_schema','adonis_schema_versions')
ORDER BY table_name, ordinal_position
```

```
tasks.title         varchar(200)  NOT NULL
tasks.status        varchar(255)  NOT NULL  default 'pending'
tasks.due_date      date          NULL
tasks               (no hay columna deleted_at)
users.full_name     varchar(255)  NULL
users.email         varchar(254)  NOT NULL
tokens.expires_at   timestamptz   NULL
tokens.created_at   timestamptz   NULL
updated_at          timestamptz   NULL   (las cuatro tablas)
organizations.name  varchar(255)  NOT NULL
resto de fechas de instante: timestamptz
```

### C3 y C5. Índices y uso

```sql
SELECT i.indrelid::regclass::text AS t, i.indexrelid::regclass::text AS idx, i.indisprimary AS pk,
       i.indisunique AS uq, i.indisvalid AS valid, pg_get_indexdef(i.indexrelid) AS def,
       s.idx_scan, pg_relation_size(i.indexrelid) AS bytes
FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid
LEFT JOIN pg_stat_user_indexes s ON s.indexrelid=i.indexrelid
WHERE c.relnamespace='public'::regnamespace AND c.relname NOT LIKE 'adonis\_schema%'
ORDER BY 1,2
```

```
users_email_unique       UNIQUE btree (email)   idx_scan 0
users_pkey                                      idx_scan 13
tasks_pkey                                      idx_scan 0
auth_access_tokens_pkey                         idx_scan 0
organizations_pkey                              idx_scan 0
```

### C4. Índices de las claves foráneas

```sql
SELECT cl.relname AS t, con.conname, a.attname AS fk_col,
       EXISTS (SELECT 1 FROM pg_index i WHERE i.indrelid=con.conrelid AND i.indisvalid
               AND i.indpred IS NULL AND i.indkey[0]=con.conkey[1]) AS indexed
FROM pg_constraint con
JOIN pg_class cl ON cl.oid=con.conrelid
JOIN pg_attribute a ON a.attrelid=con.conrelid AND a.attnum=con.conkey[1]
WHERE con.contype='f' AND con.connamespace='public'::regnamespace
ORDER BY 1
```

```
auth_access_tokens.tokenable_id  indexed = false
tasks.assignee_id                indexed = false
```

### C6. Permisos del rol del agente

```sql
SELECT r.rolname AS miembro, g.rolname AS hereda
FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.member JOIN pg_roles g ON g.oid=m.roleid
WHERE r.rolname='agente_lectura'
```

```
agente_lectura -> pg_read_all_data
```

### C7. Índices duplicados

```sql
SELECT indrelid::regclass::text AS t, indkey::text AS cols, count(*) AS n
FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid
WHERE c.relnamespace='public'::regnamespace AND c.relname NOT IN ('adonis_schema','adonis_schema_versions')
GROUP BY indrelid, indkey::text, indclass::text, indpred::text, indexprs::text
HAVING count(*)>1
```

```
(sin filas)
```

### D1. Comprobación sobre los datos de prueba

Complementa a AUD-03; no es una consulta al catálogo.

```sql
SELECT count(*) - count(DISTINCT lower(email)) AS emails_dup_sin_mayus FROM users
```

```
0
```
