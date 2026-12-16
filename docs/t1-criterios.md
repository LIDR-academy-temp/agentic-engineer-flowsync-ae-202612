# T1 · Borrar tarea · criterios

1. Dado un usuario con sesión y una tarea que existe, cuando pide DELETE /api/v1/tasks/:id, entonces responde 200 y la tarea pasa a la papelera.
2. Dado un usuario con sesión, cuando pide DELETE de un id que no existe, entonces responde 404.
3. Dado un usuario sin sesión, cuando pide DELETE /api/v1/tasks/:id, entonces responde 401 y la tarea no cambia.
4. Dado un usuario con sesión, cuando pide DELETE /api/v1/tasks/abc, entonces responde 422 y no expone detalles internos.
