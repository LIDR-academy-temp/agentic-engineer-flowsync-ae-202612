SELECT count(*) FILTER (WHERE due_date IS NOT NULL AND due_at IS NULL) AS sin_rellenar,
       count(*) FILTER (WHERE due_date IS NULL AND due_at IS NOT NULL) AS sobrantes,
       count(*) FILTER (WHERE due_at <> (due_date + 1)::timestamp AT TIME ZONE 'Europe/Madrid') AS distintas,
       count(due_at) AS rellenas
FROM tasks;
