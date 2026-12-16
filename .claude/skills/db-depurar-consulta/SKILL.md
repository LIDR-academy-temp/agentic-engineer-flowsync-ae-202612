---
name: db-depurar-consulta
description: Úsala cuando una consulta SQL se ejecuta sin errores y da números que no cuadran (faltan filas, sobran, o los recuentos y sumas no son los esperados). Depura por partes en solo lectura, contra un caso de prueba fijado antes de empezar.
---

# Depurar una consulta que da números mal

No cambia la base ni los datos. Consultas por `postgres-lectura` (skill `db-acceso-agente`).
Caso resuelto: [`ejemplos/tareas-vencidas.md`](ejemplos/tareas-vencidas.md).

## Antes de tocar nada

Ten por escrito las tres cosas. Si falta alguna, pídela.

1. **Pregunta precisa:** qué se cuenta, por quién, quién debe salir aunque tenga cero, y cada
   condición con sus bordes (¿hoy entra?, ¿y sin fecha?, ¿y lo borrado?).
2. **Esquema y reglas:** `docs/modelo-de-datos.md`, el modelo en `backend/app/models/` y
   "Definiciones" de `docs/db/README.md`. Si comentario y código discrepan, dilo.
3. **Caso de prueba:** el resultado esperado fila a fila, con los datos actuales. No lo deduzcas
   de la consulta que vas a arreglar.

Comprobación: anota `SELECT current_date, current_setting('TimeZone')` y revisa a mano, en las
filas de origen, que el resultado esperado sale de la definición.

## Pasos

### 1. Ejecutar la original

Sin retocarla. Anota qué filas difieren del caso: faltan, sobran o cambian de valor.

### 2. Arreglar un error por paso

En cada paso enseña la **consulta**, el **resultado** y **qué descubre**. Un solo cambio; si no
altera el resultado pero la definición lo exige, déjalo y dilo.

### 3. Contar filas antes y después de cada join

```sql
SELECT count(*) FROM <izquierda>;
SELECT count(*) FROM <izquierda> l LEFT JOIN <derecha> r ON <condición>;
```

Comprobación: en un `LEFT JOIN` nunca salen menos filas que a la izquierda (si salen menos, un
`WHERE` lo anuló). Si salen más, explica cada multiplicación antes de agregar; con dos joins
uno a muchos, agrega cada lado en su CTE.

### 4. Cerrar

Termina **solo** cuando el resultado coincide exactamente con el caso, fila a fila.

Si queda una diferencia y ya no encuentras errores, no está terminado: enseña las filas de origen
que la causan, di qué supuesto la explicaría (fecha de referencia, datos, definición) y pregunta.

## Errores silenciosos

| Síntoma | Causa | Arreglo |
|---|---|---|
| Desaparecen los que tienen cero | `WHERE` sobre la tabla derecha anula el `LEFT JOIN` | Condición al `ON` o a una CTE |
| Quien no tiene nada sale con 1 | `COUNT(*)` cuenta la fila de relleno | `COUNT(columna_de_la_derecha)` |
| Lo de hoy entra donde no debe | `date` comparada con `now()`: la fecha pasa a medianoche | `< CURRENT_DATE` o una fecha como parámetro |
| Cuenta lo borrado | Falta `deleted_at IS NULL` | Añadirlo en cada tabla con borrado lógico |
| Dos personas suman en una fila | Se agrupa por nombre | Agrupar por `id` |

## Herramientas

```sql
-- CTE: filtrar primero y unir después; cada CTE se puede ejecutar sola.
WITH filtradas AS (SELECT ... FROM <tabla> WHERE <condición>) SELECT ... ;

-- FILTER: ver en una fila cuánto quita cada condición.
SELECT count(*) AS todas, count(*) FILTER (WHERE <condición>) AS cumplen FROM <tabla>;

-- Ventana: el total del grupo junto a cada fila de detalle.
SELECT <columnas>, count(*) OVER (PARTITION BY <grupo_id>) AS en_su_grupo FROM <tabla>;

-- DISTINCT ON: una fila por grupo (la primera según el ORDER BY).
SELECT DISTINCT ON (<grupo_id>) * FROM <tabla> ORDER BY <grupo_id>, <criterio>, id;
```

## Qué no hacer

- No ajustes la consulta (fecha fija, `id` excluido, `LIMIT`) para que salga el número esperado.
- No cambies datos ni el caso de prueba para que coincidan.
- No arregles varias cosas a la vez ni des por buena una consulta solo porque se ejecuta.
