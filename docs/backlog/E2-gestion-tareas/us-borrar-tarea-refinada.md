# E2-10 — Borrar una tarea (refinada)

**Identificador:** pendiente de asignar (etiqueta provisional `E2-10`)
**Épica:** E2 · Gestión de tareas
**Traza:** RF-12 del [PRD](../../prd/flowsync-mvp.md)
**Origen:** refinamiento de [la historia original](./us-borrar-tarea.md), con las decisiones del equipo tras su revisión.

## Historia

> Como miembro del equipo, quiero borrar una tarea que ya no tiene sentido, para que la lista no se llene de ruido que nadie va a hacer.

Es la única acción irreversible del producto: no hay papelera, no hay histórico y los roles son planos. Por eso casi todos los criterios son guardarraíles.

---

## Criterios de aceptación

### Camino feliz

**CA-1 — Borrar una tarea**
- **Given** que estoy en la pantalla de una tarea existente
- **When** la borro y confirmo
- **Then** la tarea deja de existir y ya no aparece en la lista.

**CA-2 — Desaparece para todo el equipo**
- **Given** que he borrado una tarea
- **When** otra persona carga la lista
- **Then** esa tarea tampoco aparece para ella.

**CA-3 — Se puede borrar una tarea ajena**
- **Given** que la tarea la creó otra persona y es su responsable
- **When** la borro y confirmo
- **Then** se borra, sin necesitar ningún permiso especial.

### El guardarraíl de lo irreversible

**CA-4 — Siempre pide confirmación explícita**
- **Given** que pido borrar una tarea
- **When** el producto responde
- **Then** se me pide confirmar de forma explícita
- **And** no se borra nada antes de que confirme.

**CA-5 — La confirmación dice que no hay vuelta atrás**
- **Given** que se me está pidiendo confirmar un borrado
- **When** leo lo que se me pregunta
- **Then** queda claro que la tarea no se podrá recuperar después.

**CA-6 — Echarse atrás no borra nada**
- **Given** que se me está pidiendo confirmar un borrado
- **When** cancelo
- **Then** la tarea sigue exactamente igual que antes.

**CA-7 — Borrar no es una acción de dos clics**
- **Given** que estoy en la lista de tareas
- **When** busco cómo borrar una tarea desde su fila
- **Then** no hay ninguna forma de hacerlo desde ahí
- **And** borrar solo se puede hacer desde la pantalla de la tarea, y siempre con confirmación.

### Límites y criterios negativos

**CA-8 — No hay papelera**
- **Given** que he borrado una tarea
- **When** busco en el producto alguna forma de recuperarla
- **Then** no existe ninguna.

**CA-9 — Borrar no es «marcar como hecha»**
- **Given** que quiero quitar de la vista una tarea terminada
- **When** le pongo el estado «Hecho»
- **Then** sale de la vista por defecto, pero se puede seguir consultando
- **And** ese camino es distinto del borrado, que sí la destruye.

**CA-10 — Borrar exige haber entrado**
- **Given** que no he iniciado sesión
- **When** intento borrar una tarea
- **Then** no se borra nada.

**CA-11 — Borrar dos veces no es un error nuevo**
- **Given** que otra persona ya ha borrado una tarea que yo tenía a la vista
- **When** intento borrarla
- **Then** se me dice que esa tarea ya no existe
- **And** no se me presenta como un fallo del sistema.

---

## Decisiones

- **CA-7 y CA-11 aceptados.** Dejan de estar en estado propuesto y forman parte de la historia.
- **Cómo se comprueba CA-7:** se borra desde la pantalla de la tarea, nunca desde la fila de la lista, y siempre con confirmación. La fila conserva solo los gestos baratos, como cambiar de estado.
- **Borrado físico, sin columna `deleted_at`.** El producto ya establece que no hay papelera (CA-8). La decisión técnica se tomó antes de proponer el change de OpenSpec, para que nadie implemente un borrado lógico «por si acaso».
- **No se añaden criterios.** La historia refinada conserva exactamente los criterios CA-1 a CA-11 de la original. Los casos detectados en la revisión que no están aquí, o quedan fuera de alcance, o se resuelven al implementar dentro de estos criterios.

## Fuera de alcance

- **PA-8: qué ve alguien cuya tarea abierta borra otra persona.** Sigue abierto en el PRD.
- **La lista viva (RF-18).** CA-2 se cumple al cargar la lista, no por actualización automática.
- **Borrar varias tareas a la vez.**
- **Saber quién borró una tarea.** No hay registro ni autoría del borrado.
- **Limitar quién puede borrar.** Los roles siguen planos y cualquiera puede borrar cualquier tarea.
- **Cambiar la cascada desde `users`.** El borrado en cascada de las tareas al borrar un usuario se queda como está.
