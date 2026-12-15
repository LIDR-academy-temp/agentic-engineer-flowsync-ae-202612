---
name: db-optimizar-consulta
description: Úsala cuando una consulta va lenta o se plantea un índice. Mide con volumen, propone un solo índice justificado con el plan y compara antes y después.
---

# Optimizar una consulta

Solo desarrollo. Si la consulta además da números mal, primero `db-depurar-consulta`.
El agente no cambia la base: ni carga datos, ni ejecuta `EXPLAIN ANALYZE`, ni aplica migraciones.

## 1. Comprobar el volumen

```sql
SELECT relname, reltuples::bigint, pg_size_pretty(pg_relation_size(oid))
FROM pg_class WHERE relname = '<tabla>';
```

Con pocas filas, leer la tabla entera es lo más barato y el planificador ignora el índice: no
concluyas nada. Si falta volumen, la persona lo carga, **solo en desarrollo**: `make db-volumen`.

Comprobación: el número de filas se parece al que se quiere soportar y hay `ANALYZE` reciente.

## 2. Medir antes

El modo restringido de `postgres-lectura` rechaza `EXPLAIN ANALYZE`. Entrega a la persona este
comando y que te pase el plan (o la ruta del archivo):

```bash
{ echo 'EXPLAIN (ANALYZE, BUFFERS)'; cat <consulta.sql>; } \
  | docker compose exec -T db psql -U flowsync -d flowsync -v ON_ERROR_STOP=1 \
  > docs/db/medidas/<nombre>-antes.txt
```

`EXPLAIN ANALYZE` **ejecuta la sentencia**. Si modifica datos, va entre `BEGIN;` y `ROLLBACK;`
(las secuencias avanzan igual y lo que salga de la base no se deshace).

Comprobación: el archivo trae `Execution Time` y `Buffers`. Ejecuta dos veces y guarda la segunda,
para comparar con la caché caliente. Si el agente no tiene el archivo, lo pide; no lo inventa.

## 3. Proponer un solo índice

Antes, mira los que ya hay (`pg_indexes`) y si ampliar uno basta. Justifícalo con el plan:

- **Columnas y orden:** las de igualdad antes que las de rango.
- **Parcial:** solo si las consultas repiten esa condición; di qué deja fuera.
- **Qué consulta mejora** y cuál no.
- **Estimación**, marcada como estimación.
- **Coste:** espacio, escrituras (más entradas, menos actualizaciones HOT) y creación.

Si es parcial o no empieza por una clave foránea, no cubre su cascada: dilo.

## 4. Migrar

Skill `db-migracion-lucid`, con `CREATE INDEX CONCURRENTLY` y sin transacción. La aplica la persona.

Si la creación concurrente falla, queda un índice inválido, que cuesta en escrituras y no se usa:

```sql
SELECT indexrelid::regclass FROM pg_index WHERE NOT indisvalid;
```

La persona lo borra (`DROP INDEX CONCURRENTLY <indice>`) y repite la migración, o lo reconstruye
con `REINDEX INDEX CONCURRENTLY <indice>`. Con `REINDEX` la migración sigue pendiente y al repetirla
fallará porque el índice ya existe: ante una migración fallida, mejor borrar y repetir.

## 5. Medir después y registrar

El mismo comando del paso 2, con `-despues.txt`, el mismo volumen y la misma base.

Comprobación: el plan usa el índice y bajan buffers y tiempo. Si no, dilo y propón borrarlo.
Añade la entrada en `docs/db/indices.md` (también lo que la estimación no acertó) y cierra
`PENDIENTE DE MIGRACION` en `docs/modelo-de-datos.md`.

## Qué no hacer

- No crees varios índices a la vez: no sabrás cuál sirvió.
- No presentes un coste del planificador ni una estimación como tiempo medido.
- No cargues volumen ni midas contra una base que no sea la de desarrollo.
