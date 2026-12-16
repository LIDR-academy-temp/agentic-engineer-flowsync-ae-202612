-- Tareas vencidas por responsable. Depuración: .claude/skills/db-depurar-consulta/ejemplos/
--
-- "Vencida": no está en la papelera (deleted_at IS NULL), no está hecha
-- (status <> 'done') y su fecha límite es anterior a hoy. Vencer hoy todavía no
-- cuenta, y una tarea sin fecha nunca vence.
--
-- "Hoy": CURRENT_DATE es el día en la zona horaria de la conexión (SHOW TimeZone),
-- no en la de quien mira. Cerca de medianoche, dos conexiones con zonas distintas
-- pueden dar resultados distintos.
--
-- Fecha como parámetro: sustituye CURRENT_DATE por
--   psql:   CAST(:'hoy' AS date)   y ejecuta con  -v hoy=AAAA-MM-DD
--   driver: CAST($1 AS date)
--   Lucid:  CAST(:hoy AS date)     con  db.rawQuery(sql, { hoy })
--
-- Vencidas por responsable, incluidos quienes no tienen ninguna.
-- Vencida: no está en la papelera, no está hecha y su fecha es anterior a hoy.
WITH vencidas AS (
  SELECT id, assignee_id, due_date
  FROM tasks
  WHERE deleted_at IS NULL
    AND status <> 'done'
    AND due_date < CURRENT_DATE
)
SELECT u.id, u.full_name AS responsable,
       COUNT(v.id) AS vencidas,
       MIN(v.due_date) AS la_mas_antigua
FROM users u
LEFT JOIN vencidas v ON v.assignee_id = u.id
GROUP BY u.id, u.full_name
ORDER BY vencidas DESC, u.id;
