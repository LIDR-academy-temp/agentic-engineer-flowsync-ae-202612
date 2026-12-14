-- Rol de solo lectura para el agente (bloque 1). Solo para la base local de
-- desarrollo: la contraseña es local, como la de compose.yaml.
\set ON_ERROR_STOP on
CREATE ROLE agente_lectura LOGIN PASSWORD 'agente_lectura';
-- Lectura de todas las tablas, también de las que se creen después.
GRANT pg_read_all_data TO agente_lectura;
-- Red de seguridad, no candado: la propia conexión puede desactivarlo.
ALTER ROLE agente_lectura SET default_transaction_read_only = on;
-- Una consulta del agente no puede quedarse colgada.
ALTER ROLE agente_lectura SET statement_timeout = '5s';
\du agente_lectura
