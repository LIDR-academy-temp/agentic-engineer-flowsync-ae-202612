-- Carga de volumen para medir consultas. SOLO la base de desarrollo local.
--   make db-volumen
-- Tamaño: variables de psql `personas` y `tareas` (por defecto 200 y 500000).
-- setseed fija el reparto; las fechas son relativas al día de la carga.
\set ON_ERROR_STOP on
\timing on

-- Se niega a seguir salvo que la base se llame flowsync y la conexión sea por el
-- socket local (inet_server_addr() es NULL), como la de `docker compose exec`.
DO $$
BEGIN
  IF current_database() <> 'flowsync' OR inet_server_addr() IS NOT NULL THEN
    RAISE EXCEPTION 'semilla-volumen: solo la base de desarrollo "flowsync" por socket local (base: %, servidor: %)',
      current_database(), coalesce(host(inet_server_addr()), 'socket');
  END IF;
END $$;

\if :{?personas}
\else
  \set personas 200
\endif
\if :{?tareas}
\else
  \set tareas 500000
\endif

SELECT EXISTS (SELECT 1 FROM users WHERE email LIKE 'volumen%@example.com') AS ya_cargado \gset
\if :ya_cargado
  \echo 'El volumen ya está cargado: no se inserta nada.'
\else
  SELECT setseed(0.42);
  BEGIN;
  INSERT INTO users (full_name, email, password, created_at)
  SELECT 'Volumen ' || g, 'volumen' || g || '@example.com', 'sin-acceso', now()
  FROM generate_series(1, :personas) AS g;

  INSERT INTO tasks (title, status, assignee_id, due_date, deleted_at, created_at)
  SELECT 'Tarea de volumen ' || s.g,
         CASE WHEN s.r1 < 0.85 THEN 'done' WHEN s.r1 < 0.95 THEN 'pending' ELSE 'in_progress' END,
         v.ids[1 + s.g % array_length(v.ids, 1)],
         CASE WHEN s.r2 < 0.7 THEN CURRENT_DATE + (s.r3 * 300 - 100)::int END,
         CASE WHEN s.r4 < 0.05 THEN now() - s.r3 * 30 * interval '1 day' END,
         now()
  FROM (SELECT g, random() AS r1, random() AS r2, random() AS r3, random() AS r4
        FROM generate_series(1, :tareas) AS g) AS s,
       (SELECT array_agg(id ORDER BY id) AS ids
        FROM users WHERE email LIKE 'volumen%@example.com') AS v;
  COMMIT;
  VACUUM ANALYZE users;
  VACUUM ANALYZE tasks;
\endif

SELECT count(*) AS tareas, count(due_date) AS con_fecha, count(deleted_at) AS en_papelera,
       count(*) FILTER (WHERE deleted_at IS NULL AND status <> 'done'
                          AND due_date < CURRENT_DATE) AS vencidas
FROM tasks;
