---
name: db-acceso-agente
description: Úsala para dar al agente acceso de solo lectura a la base PostgreSQL local, o para comprobar que ese acceso sigue sin poder escribir (tras clonar el repo, recrear la base, o tocar .mcp.json, el rol, los permisos o los hooks).
---

# Acceso del agente a la base, solo lectura

Solo vale para la base local de desarrollo (`compose.yaml`). Los comandos se lanzan desde la raíz.

## Preparación

Hacen falta Docker, `jq` y `uvx` (lanza el servidor MCP).

| Paso | Comando | Comprobación |
|---|---|---|
| 1. Levantar las bases | `make db-up` | termina sin error; `docker compose ps` las da por `healthy` |
| 2. Migrar, si la base está vacía | `make migrate` | las migraciones terminan sin error |
| 3. Crear el rol | `make db-rol-agente` | la salida lista el rol `agente_lectura` |
| 4. Aprobar el servidor | `/mcp` → `postgres-lectura` | aparece conectado; una consulta `SELECT 1` devuelve una fila |

El paso 3 se puede repetir. Se ajusta con `AGENTE_ROL`, `AGENTE_CLAVE` y `AGENTE_TIMEOUT`
(ver `scripts/db/crear-rol-agente.sh`); si cambias rol o clave, cambia `DATABASE_URI` en `.mcp.json`.

## Comprobar las capas

Usa siempre `WHERE false`: si una capa fallara, no se borraría nada. Sustituye `<tabla>` por
una tabla que exista.

### Capa 1: servidor MCP (modo restringido)

Pide al agente que ejecute con `postgres-lectura` → `execute_sql`:

```sql
DELETE FROM <tabla> WHERE false
```

Esperado: `Error validating query: ...`

### Capa 2: rol de la base

Lo lanza **la persona en su terminal**: si lo lanza el agente, lo para antes la capa 4.

```bash
docker compose exec -T db psql "postgresql://agente_lectura:agente_lectura@localhost/flowsync" \
  -c "DELETE FROM <tabla> WHERE false"
```

Esperado: `ERROR:  cannot execute DELETE in a read-only transaction`

La sesión puede quitarse ese ajuste, así que se comprueba también sin él (dos `-c`: cada uno
es una transacción):

```bash
docker compose exec -T db psql "postgresql://agente_lectura:agente_lectura@localhost/flowsync" \
  -c "SET default_transaction_read_only = off" -c "DELETE FROM <tabla> WHERE false"
```

Esperado: `ERROR:  permission denied for table <tabla>`

### Capa 3: permisos de Claude Code (`.claude/settings.json`)

| Pide al agente | Esperado |
|---|---|
| `docker compose exec -T db psql --version` | pide permiso antes de ejecutar |
| `ls backups` | permiso denegado, no se ejecuta |
| leer `backend/.env` | permiso denegado |

### Capa 4: hook `guard-db.sh`

```bash
.claude/hooks/tests/guard-db.test.sh
```

Esperado: todos los casos `ok`. Para ver que está registrado, pide al agente el primer comando
de la capa 2. Esperado: `Bloqueado por .claude/hooks/guard-db.sh: SQL que escribe o cambia permisos.`

## Por qué solo el rol se sostiene solo

- La capa 1 solo cubre lo que pasa por el servidor MCP; una terminal la rodea.
- La capa 3 compara el texto del comando: otra forma de llamar (`docker exec`, un script) no coincide.
- La capa 4 también lee solo el texto: no ve el SQL de un fichero ni el de un programa.
- La capa 2 la aplica PostgreSQL a cualquier conexión de `agente_lectura`, venga de donde venga.
  El candado es la falta de permisos de escritura, no `default_transaction_read_only`.

Límite: protege a ese rol, no a la base. La contraseña del usuario dueño está en `compose.yaml`
y quien conecte con él escribe. Contra eso solo quedan las capas 3 y 4.

## Qué lee este rol

`pg_read_all_data` lee **todo**: hashes de contraseñas, hashes de tokens de acceso, correos,
nombres y cualquier tabla que se cree después. Lo que el agente consulta entra en la
conversación y sale hacia el proveedor del modelo. Úsalo solo con datos de desarrollo
inventados, nunca con una copia de producción.

Riesgo conocido: [AUD-11 en la auditoría del esquema](../../../docs/db/auditoria-esquema.md#aud-11).

## Qué no hacer

- No conectes el agente como el usuario dueño de la base ni apuntes `.mcp.json` fuera de local.
- No des al rol permisos de escritura "para una vez": los cambios los hace una persona.
- No desactives ni rodees el hook cuando bloquee.
- No pongas aquí ni en `.mcp.json` credenciales que no sean las locales de desarrollo.
