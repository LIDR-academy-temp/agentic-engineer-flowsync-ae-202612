```yaml
paths:
  - "backend/app/**/*.ts"
```

# Backend de FlowSync

- Controlador: recibe, valida con un validador de VineJS y responde con un transformer. Sin lógica de negocio.
- La lógica de dominio (por ejemplo, si una tarea está vencida) vive en el modelo `Task`.
- Las tareas con `deleted_at` solo se leen por `TrashedTask`; `Task` ya las esconde.
