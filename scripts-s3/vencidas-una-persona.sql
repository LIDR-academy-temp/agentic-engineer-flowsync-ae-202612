-- Las vencidas de una persona: la misma definición, filtrando por responsable.
SELECT id, title, due_date
FROM tasks
WHERE assignee_id = (SELECT id FROM users WHERE email = 'volumen1@example.com')
  AND deleted_at IS NULL
  AND status <> 'done'
  AND due_date < CURRENT_DATE
ORDER BY due_date;
