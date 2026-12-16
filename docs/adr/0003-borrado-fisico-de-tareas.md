# 3. Las tareas se borran de forma física, sin papelera ni marca de borrado

- **Estado:** Reemplazado por el [ADR 0004 — Las tareas se borran de forma lógica](./0004-borrado-logico-de-tareas.md)
- **Fecha:** 2026-12-09
- **Decisores:** pendiente de quien lo acepte
- **Origen:** decisión 1 del `design.md` del change
  [`2026-12-09-borrar-tarea`](../../openspec/changes/archive/2026-12-09-borrar-tarea/design.md),
  tomada antes de proponerlo y recogida también en la
  [historia refinada E2-10](../backlog/E2-gestion-tareas/us-borrar-tarea-refinada.md#decisiones)

## Contexto y problema

[RF-12 del PRD](../prd/flowsync-mvp.md) exige que **cualquier tarea, propia o ajena, se pueda
borrar**. Es la única acción irreversible del producto, y el PRD la deja así a sabiendas:

- **PA-2** dice que RF-12 «borra de forma irreversible y lo compensa con una confirmación», y que eso
  es «aceptable para un caso de estudio; para uso real habría que revisarlo».
- La sección 4.2 excluye del producto el **«Histórico, auditoría, “qué ha cambiado desde que
  miraste”»**, porque «introduce el tiempo como segundo concepto».
- **RNF-7** prohíbe registrar o exponer actividad atribuible a una persona más allá de los cambios en
  las tareas.
- El supuesto declarado 2 (4.3) fija **roles planos**: todos ven y editan todo, incluidas las tareas
  ajenas.

La historia E2-10 lo convierte en criterios: **CA-8** («no hay papelera») y **CA-9** (marcar como
«Hecho» saca la tarea de la vista pero la conserva; el borrado «sí la destruye»).

El producto ya decidió que no hay vuelta atrás. Faltaba decidir **cómo se guarda eso en la base de
datos**. Con un borrado lógico, la interfaz podría cumplir CA-8 mientras la tarea sigue almacenada, y
esa diferencia entre lo que el producto promete y lo que el sistema guarda es lo que este ADR
resuelve.

Lo que condiciona la decisión en el código, comprobado el 2026-12-09:

- Las tareas viven en una sola tabla, `tasks`
  ([migración](../../backend/database/migrations/1786642030284_create_tasks_table.ts)). **Ninguna otra
  tabla la referencia**: las dos únicas claves foráneas del esquema (`tasks.assignee_id` y la de
  `access_tokens`) apuntan a `users`. Borrar una tarea no arrastra nada.
- La clave primaria es `integer primary key autoincrement` en SQLite, así que **el identificador de
  una tarea borrada no se reutiliza**: una petición tardía nunca acaba sobre otra tarea nueva.
- Las cuatro operaciones que leen o cambian una tarea concreta (`show`, `destroy`, el cambio de estado
  y la fecha) la cargan con `Task.findOrFail(params.id)`. La lista hace su propia consulta en
  `TasksController.index`.

## Factores de decisión

- **Coherencia con el producto.** Lo que el sistema guarda tiene que coincidir con lo que el producto
  promete (CA-8, CA-9, PA-2).
- **Una tarea borrada debe ser indistinguible de una que nunca existió** para cualquier consulta de la
  API. Es lo que exige el requisito *El borrado es definitivo* de la
  [spec viva](../../openspec/specs/tasks/spec.md).
- **Sin datos que nadie pueda ver.** La sección 4.2 y RNF-7 excluyen el histórico, la auditoría y la
  actividad atribuible a una persona.
- **Superficie de error pequeña.** Cuantos menos sitios tengan que acordarse de una regla, menos sitios
  pueden olvidarla.

## Opciones consideradas

1. **Borrado físico.** `DELETE` elimina la fila de `tasks`.
2. **Borrado lógico.** Una columna `deleted_at` marca la tarea y toda consulta excluye las marcadas.
3. **Borrado físico con registro de borrados.** Se elimina la fila, pero antes se copia a una tabla
   aparte o a un registro de auditoría.

## Resultado de la decisión

**Opción elegida: 1, borrado físico.** Es la única que hace cierto en la base de datos lo que el
producto ya promete, y la única que no exige que cada consulta recuerde una regla.

Así está implementado desde el commit `8cda662`. `TasksController.destroy`
([`tasks_controller.ts`](../../backend/app/controllers/tasks_controller.ts)) carga la tarea con
`findOrFail`, la borra con `task.delete()` y responde `204`. No hay migración, columna `deleted_at` ni
ruta para recuperar. Los tests de
[`delete.spec.ts`](../../backend/tests/functional/tasks/delete.spec.ts) sujetan la consecuencia
observable: tras borrar, `GET /api/v1/tasks/:id` da `404`, la tarea no aparece en la lista sin acotar
ni acotada por ninguno de los tres estados, y una tarea marcada como «Hecho» sí sigue apareciendo.

### Consecuencias

#### Positivas

- **El sistema dice la verdad.** Cuando la interfaz diga que la tarea no se puede recuperar (CA-5),
  será cierto también en la base de datos y no solo en pantalla.
- **Ninguna consulta tiene que recordar nada.** La lista y las cuatro operaciones sobre una tarea
  concreta funcionan sin cambios: una fila que no existe no la devuelve ninguna consulta. Con un
  borrado lógico, cada una de esas consultas sería un sitio donde olvidar el filtro.
- **Un borrado tardío no puede acabar en otra tarea.** Gracias al `autoincrement`, el `404` ante una
  tarea ya borrada (CA-11) no depende de que nadie haya creado otra con el mismo identificador.
- **No se guardan datos que el producto excluye.** No queda copia de lo que alguien quiso eliminar, en
  línea con la sección 4.2 y RNF-7.
- **Coste mínimo.** Sin migración, sin columna y sin índice. El change no tocó el esquema.

#### Negativas

- **Un error no tiene arreglo dentro del producto.** Una tarea borrada por accidente o con malicia se
  pierde. El único guardarraíl es la confirmación explícita de CA-4 a CA-7, que pertenece al change de
  interfaz y **todavía no está construida**. Hasta entonces, la operación solo la alcanza quien llama a
  la API directamente.
- **Combinado con el registro abierto, cualquiera puede vaciar el tablero (PA-10).** Quien se registre
  entra en el espacio y puede borrarlo todo sin dejar rastro. El PRD lo da por irrelevante en una demo
  local y relevante en cuanto se despliegue.
- **No se sabe quién borró qué ni cuándo.** Es coherente con la sección 4.2, pero ante un borrado
  indebido no hay nada que consultar.
- **Fuera del producto tampoco hay red.** El repositorio no contiene ningún mecanismo de copia de
  seguridad: la base de datos es el fichero `backend/tmp/db.sqlite3`. Que exista alguna copia fuera
  del repo depende de cada entorno (supuesto: no se ha podido comprobar ninguna).
- **Pasar después a una papelera sale más caro.** Si se revisa PA-2, habrá que añadir la columna, el
  filtro en cada consulta y las rutas de recuperar y listar borradas. Y no recuperará nada de lo
  borrado antes del cambio.
- **No es el único borrado físico del esquema, ni está gobernado por esta decisión.** `tasks.assignee_id`
  tiene `onDelete('CASCADE')`: borrar una cuenta borraría todas sus tareas. Hoy no existe ningún
  endpoint para borrar cuentas, y cambiar esa cascada quedó fuera del alcance de E2-10.

## Pros y contras de las opciones

### 1. Borrado físico

- **Bien:** coincide con CA-8, CA-9 y PA-2 sin matices.
- **Bien:** ninguna consulta necesita filtro; la regla se cumple por construcción.
- **Bien:** sin cambios de esquema.
- **Mal:** irreversible también ante errores.
- **Mal:** no deja rastro del borrado.

### 2. Borrado lógico (`deleted_at`)

- **Bien:** permitiría recuperar, si algún día el producto lo quisiera.
- **Mal:** guarda datos que nadie puede ver ni recuperar, porque el producto no tiene papelera. Es
  coste sin uso.
- **Mal:** exige excluir las marcadas en cada consulta: la lista y las cuatro operaciones que usan
  `findOrFail`. Basta con olvidar una para que una tarea borrada vuelva a aparecer o se pueda
  modificar, que es justo lo que prohíbe *El borrado es definitivo*.
- **Mal:** contradice CA-9: la tarea no estaría destruida, solo oculta.
- **Mal:** necesita una migración y una columna que hoy no tendrían ningún consumidor.

### 3. Borrado físico con registro de borrados

- **Bien:** mantiene las consultas limpias y deja una forma de reconstruir lo borrado.
- **Mal:** es un histórico o una auditoría con otro nombre, y la sección 4.2 del PRD los excluye.
- **Mal:** guardaría quién borró qué, que es actividad atribuible a una persona, algo que RNF-7
  prohíbe registrar.
- **Mal:** el registro de autoría está fuera del alcance de E2-10 por decisión explícita.

## Cuándo habría que reemplazar este ADR

Este ADR deja de valer, y habría que escribir otro que lo reemplace, si ocurre cualquiera de estas
cosas:

- **Se revisa PA-2 y el producto quiere papelera o deshacer.** Es la condición que el propio PRD anota
  («para uso real habría que revisarlo»).
- **FlowSync se despliega en algún sitio accesible** con el registro abierto actual. PA-10 deja de ser
  irrelevante, y alguna forma de recuperar o de atribuir un borrado pasa a ser necesaria.
- **Entran en el alcance el histórico o la auditoría** que hoy excluye la sección 4.2. Un registro de
  cambios no tendría sentido si los borrados desaparecen sin dejar rastro.
- **Las tareas pasan a tener dependientes.** Comentarios, adjuntos o subtareas (hoy también excluidos
  en 4.2) colgarían de `tasks`, y borrar una fila dejaría de ser una operación aislada.
- **Aparece una obligación de conservar datos** que impida destruirlos al momento (supuesto: hoy no
  hay ninguna documentada en el repositorio).

## Más información

- PRD: [RF-12, PA-2, PA-8, PA-10, sección 4.2, supuestos 4.3 y RNF-7](../prd/flowsync-mvp.md).
- Historia: [E2-10 refinada](../backlog/E2-gestion-tareas/us-borrar-tarea-refinada.md), CA-8 y CA-9.
- Change: [`2026-12-09-borrar-tarea`](../../openspec/changes/archive/2026-12-09-borrar-tarea/), con la
  decisión 1 de su `design.md`.
- Spec viva: requisitos *Borrado de cualquier tarea*, *El borrado es definitivo* y *Borrar una tarea que
  ya no existe* en [`openspec/specs/tasks/spec.md`](../../openspec/specs/tasks/spec.md).
- Tests: [`backend/tests/functional/tasks/delete.spec.ts`](../../backend/tests/functional/tasks/delete.spec.ts).
- Relación con otros ADR: ni el [0001](./0001-openspec-como-fuente-de-verdad.md) ni el
  [0002](./0002-tests-como-fuente-de-verdad-ejecutable.md) tratan esta decisión, y este ADR no
  reemplaza a ninguno.
