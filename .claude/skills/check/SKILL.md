---
name: check
description: Comprueba que el proyecto está sano. Úsala antes de dar una tarea por terminada o cuando te pidan verificar el proyecto.
---

Comprueba el proyecto en este orden y no cambies ningún archivo:

1. En `backend/`: `npm run lint` y `npm run typecheck`.
2. En `frontend/`: `npm run lint` y `npm run build`.
3. Cierra con una tabla de tres columnas: comando, resultado (pasa o falla) y, si falla, el primer error.
