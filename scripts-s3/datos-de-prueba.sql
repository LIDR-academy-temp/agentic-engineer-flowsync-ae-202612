-- 5 personas y 13 tareas de prueba, con las fechas relativas a hoy.
\set ON_ERROR_STOP on
BEGIN;
INSERT INTO users (full_name, email, password, created_at) VALUES
  ('Ana Ruiz',    'ana@example.com',   'sin-acceso', now()),
  ('Bruno Gil',   'bruno@example.com', 'sin-acceso', now()),
  ('Carla Sanz',  'carla@example.com', 'sin-acceso', now()),
  ('Diego Mora',  'diego@example.com', 'sin-acceso', now()),
  ('Elena Vidal', 'elena@example.com', 'sin-acceso', now());

INSERT INTO tasks (title, status, assignee_id, due_date, created_at)
SELECT t.titulo, t.estado, u.id, CURRENT_DATE + t.dias, now()
FROM (VALUES
  (1,  '[prueba] Preparar la demo',        'in_progress', 'ana@example.com',   -3),
  (2,  '[prueba] Revisar el contrato',     'pending',     'ana@example.com',    0),
  (3,  '[prueba] Enviar el informe',       'done',        'ana@example.com',   -5),
  (4,  '[prueba] Llamar al proveedor',     'pending',     'ana@example.com',   -1),
  (5,  '[prueba] Actualizar la web',       'in_progress', 'bruno@example.com', -2),
  (6,  '[prueba] Cerrar el presupuesto',   'pending',     'ana@example.com',   -4),
  (7,  '[prueba] Ordenar el archivo',      'done',        'bruno@example.com', -2),
  (8,  '[prueba] Planificar el trimestre', 'pending',     'bruno@example.com',  7),
  (9,  '[prueba] Diseñar el cartel',       'done',        'carla@example.com', -1),
  (10, '[prueba] Pedir presupuestos',      'pending',     'carla@example.com', NULL),
  (11, '[prueba] Archivar facturas',       'done',        'carla@example.com', NULL),
  (12, '[prueba] Preparar la reunión',     'pending',     'elena@example.com',  1),
  (13, '[prueba] Revisar la propuesta',    'pending',     'elena@example.com',  0)
) AS t(orden, titulo, estado, correo, dias)
JOIN users u ON u.email = t.correo
ORDER BY t.orden;
COMMIT;
