# E2-10 — Borrar una tarea (refinada)

**Identificador:** pendiente de asignar (etiqueta provisional `E2-10`)
**Épica:** E2 · Gestión de tareas
**Traza:** RF-12 del [PRD](../../prd/flowsync-mvp.md)
**Parte de:** [us-borrar-tarea.md](us-borrar-tarea.md)

## Historia

> Como miembro del equipo, quiero borrar una tarea que ya no tiene sentido, para que la lista no se llene de ruido que nadie va a hacer.

---

## Criterios de aceptación

### Camino feliz

**CA-1 — Borrar una tarea**
**Given** que estoy sobre una tarea existente
**When** la borro y confirmo
**Then** desaparece de la lista.

**CA-2 — Desaparece para todo el equipo**
**Given** que he borrado una tarea
**When** otra persona mira la lista
**Then** esa tarea tampoco está para ella.

**CA-3 — Se puede borrar una tarea ajena**
**Given** que la tarea la creó y la lleva otra persona
**When** la borro y confirmo
**Then** se borra, sin permiso especial.

### El guardarraíl de lo irreversible

**CA-4 — Siempre pide confirmación explícita**
**Given** que pido borrar una tarea
**When** se me responde
**Then** se me pide confirmar de forma explícita antes de borrar nada.

**CA-5 — La confirmación dice que no hay vuelta atrás**
**Given** que se me está pidiendo confirmar un borrado
**When** leo lo que se me pregunta
**Then** entiendo que la tarea no se puede recuperar después.

**CA-6 — Echarse atrás no borra nada**
**Given** que se me está pidiendo confirmar un borrado
**When** cancelo
**Then** la tarea sigue exactamente igual que antes.

**CA-7 — Borrar no es una acción de dos clics**
**Given** que estoy en la lista
**When** busco cómo borrar una tarea
**Then** la fila de la lista no ofrece borrarla
**And** borrar solo se hace desde la pantalla de la tarea, siempre con confirmación, de modo que nunca se completa por accidente en el mismo gesto que cambiar el estado.

### Límites y criterios negativos

**CA-8 — No hay papelera**
**Given** que he borrado una tarea
**When** busco por el producto la manera de recuperarla
**Then** no existe ninguna.

**CA-9 — Borrar no es «marcar como hecha»**
**Given** que quiero quitar de la vista una tarea terminada
**When** uso el estado «Hecho»
**Then** sale de la vista por defecto pero sigue siendo consultable
**And** eso es un camino distinto del borrado, que sí la destruye.

**CA-10 — Borrar exige haber entrado**
**Given** que no he iniciado sesión
**When** intento borrar una tarea
**Then** no se borra nada.

**CA-11 — Borrar dos veces no es un error nuevo**
**Given** que otra persona ha borrado ya una tarea que yo tenía a la vista
**When** intento borrarla
**Then** se me dice que ya no existe
**And** no se me presenta como un fallo del sistema.

---

## Decisiones

- **CA-7 y CA-11 quedan aceptados.** Dejan de ser propuestas y pasan a ser criterios de la historia.
- **Cómo se comprueba CA-7:** borrar se hace desde la pantalla de la tarea, no desde la fila de la lista, y siempre con confirmación.
- **Borrado físico, sin columna `deleted_at`.** El producto ya dice que no hay papelera (CA-8), así que no se guarda nada de la tarea borrada. Decisión técnica tomada antes de proponer el change.
- **Sin criterios nuevos.** Esta versión no añade más criterios que los de la historia original; solo se concreta la comprobación de CA-7 y se da por aceptado CA-11.

## Fuera de alcance

- **PA-8:** qué ve alguien cuya tarea abierta borra otra persona.
- **Lista viva (RF-18):** la actualización automática de la lista.
- **Borrado en lote.**
- **Saber quién borró** una tarea.
- **Limitar quién puede borrar:** los roles siguen siendo planos.
- **Cambiar la cascada desde `users`:** el comportamiento de `onDelete('CASCADE')` sobre `assignee_id` no se toca.
