## Decisions

- **`today` opcional.** Obligatorio rompería a los clientes actuales; el día del servidor contradice «El día de referencia lo pone quien mira».
- **`today` vacío es un `422`**, como en el detalle.
- **Nombre `overdue`**, pedido así. El detalle mantiene `isOverdue` para no romper su contrato.
- **Argumento opcional en `TaskTransformer`**: alta, cambio de estado y restauración no cambian. La regla sigue siendo `Task.isOverdueOn()`, en el modelo.
