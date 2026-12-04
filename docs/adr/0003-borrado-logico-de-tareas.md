# 3. Las tareas se borran de forma lógica, con `deleted_at`

- **Estado:** Aceptado
- **Fecha:** 2026-12-04
- **Ámbito:** capability `tasks`, historia [E2-10](../backlog/E2-gestion-tareas/us-borrar-tarea.md)

## Contexto

El 2026-10-02 se resolvió PA-2: borrar una tarea la manda a una papelera
([RF-12 enmendado](../prd/flowsync-mvp.md)). La tarea desaparece para todos, cualquier miembro puede
restaurarla con su título, estado, responsable y fecha intactos, y la papelera no se vacía sola.

Lo que hay en el repositorio al tomar la decisión:

- La API todavía no borra tareas.
- La tabla `tasks` no tiene columna `deleted_at`.
- La FK `assignee_id` lleva `onDelete('CASCADE')`: borrar un usuario elimina físicamente sus tareas.

## Opciones consideradas

1. **Borrado lógico:** columna `deleted_at` en `tasks`, nulable; con valor, la tarea está en la
   papelera.
2. **Tabla aparte de tareas borradas:** mover la fila al borrar y devolverla al restaurar.
3. **Borrado físico:** eliminar la fila. No cumple RF-12 enmendado.

## Decisión

**Borrado lógico con `deleted_at`.** `NULL` significa tarea activa; una marca de tiempo con zona
horaria (`timestamptz`) dice cuándo se borró, que es lo que pide CA-8. Restaurar es volver a poner
`NULL`, sin copiar datos, así que CA-8b se cumple sin reconstruir nada.

La tabla aparte se descarta porque obliga a mantener dos esquemas iguales y a mover filas en cada
borrado y cada restauración.

## Consecuencias

- **Cada lectura de tareas tiene que excluir las borradas** (lista, filtros, tarea suelta, cambio de
  estado y cambio de fecha: CA-8c). Si una consulta lo olvida, devuelve tareas borradas sin que nada
  falle.
- La columna es nulable y las filas existentes se quedan en `NULL`: la migración no reescribe datos.
- Las consultas habituales miran solo las tareas activas, lo que hace candidato un índice parcial
  `WHERE deleted_at IS NULL`. Se decide midiendo, no por adelantado.
- El borrado en cascada desde `users` sigue siendo físico, también para lo que esté en la papelera.
  Hoy el producto no borra usuarios.
- Cuánto tiempo se guarda lo borrado y quién puede vaciar la papelera quedan abiertos en el PRD.
- La decisión se deshace mientras no haya nada en la papelera. Con tareas borradas, quitar la columna
  las haría reaparecer o exigiría eliminarlas.
