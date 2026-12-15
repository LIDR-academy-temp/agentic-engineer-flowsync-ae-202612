# Caso: tareas vencidas por responsable

Personas anonimizadas (A–E). La versión validada está en
`backend/database/queries/tareas_vencidas_por_responsable.sql`.

## Antes de tocar nada

- **Pregunta:** ¿cuántas tareas vencidas tiene cada responsable? Salen todas las personas, también
  con cero. Vencida: no está en la papelera, no está hecha y su fecha límite es anterior a hoy.
- **Esquema:** `tasks.assignee_id → users.id`, `due_date` es `date` y nulable, `deleted_at` marca
  la papelera.
- **Caso esperado:** A 2, B 1, C 0, D 0, E 0.

## Original

```sql
SELECT u.full_name AS responsable, COUNT(*) AS vencidas
FROM users u
LEFT JOIN tasks t ON t.assignee_id = u.id
WHERE t.due_date <= now() AND t.status <> 'done'
GROUP BY u.full_name
ORDER BY vencidas DESC, responsable;
```

Resultado: A 4, B 1, E 1. Faltan C y D.

## Paso 1: los filtros pasan del WHERE al ON

```sql
SELECT u.full_name AS responsable, COUNT(*) AS vencidas
FROM users u
LEFT JOIN tasks t ON t.assignee_id = u.id AND t.due_date <= now() AND t.status <> 'done'
GROUP BY u.full_name
ORDER BY vencidas DESC, responsable;
```

Resultado: A 4, B 1, C 1, D 1, E 1.
**Descubre:** el `WHERE` convertía el `LEFT JOIN` en `INNER JOIN`. Aparece el error siguiente: C y
D salen con 1.

## Paso 2: COUNT(t.id)

```sql
SELECT u.full_name AS responsable, COUNT(t.id) AS vencidas
FROM users u
LEFT JOIN tasks t ON t.assignee_id = u.id AND t.due_date <= now() AND t.status <> 'done'
GROUP BY u.full_name
ORDER BY vencidas DESC, responsable;
```

Resultado: A 4, B 1, E 1, C 0, D 0.
**Descubre:** `COUNT(*)` contaba la fila de relleno del `LEFT JOIN`.

## Paso 3: < current_date

```sql
SELECT u.full_name AS responsable, COUNT(t.id) AS vencidas
FROM users u
LEFT JOIN tasks t ON t.assignee_id = u.id AND t.due_date < current_date AND t.status <> 'done'
GROUP BY u.full_name
ORDER BY vencidas DESC, responsable;
```

Resultado: A 3, B 1, C 0, D 0, E 0.
**Descubre:** `<= now()` daba por vencidas las que vencen hoy.

## Paso 4: excluir la papelera

```sql
SELECT u.full_name AS responsable, COUNT(t.id) AS vencidas
FROM users u
LEFT JOIN tasks t ON t.assignee_id = u.id AND t.due_date < current_date AND t.status <> 'done'
                 AND t.deleted_at IS NULL
GROUP BY u.full_name
ORDER BY vencidas DESC, responsable;
```

Resultado: igual que en el paso 3.
**Descubre:** faltaba una condición de la definición. No cambiaba nada porque la papelera estaba
vacía: que el resultado no se mueva no prueba que la condición sobre.

## Versión final

Además agrupa por `id`, para no juntar homónimos (con estos datos no había ninguno).

```sql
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
```

Resultado: A 3, B 1, C 0, D 0, E 0.

## Filas en el join

Recuento hecho después de la depuración; hazlo en cada paso.

| Consulta | Filas |
|---|---|
| `users` sola | 5 |
| `LEFT JOIN` sin filtros | 14 |
| Original (filtros en el `WHERE`) | 6 |
| Paso 1 (filtros en el `ON`) | 8 |
| Join final | 7 |

## La diferencia que quedó

A da 3 y el caso decía 2, así que la consulta **no** coincidió con el caso tal como se planteó.
Sus tres filas cumplían la definición. Con la fecha de referencia del día anterior, el resultado
coincidía fila a fila, pero eso no prueba que fuera la causa: también lo explicaría una tarea que
debiera estar en la papelera. No se ajustó la consulta. La versión con A 3 se validó después; la
causa de la diferencia en el caso no se confirmó.
