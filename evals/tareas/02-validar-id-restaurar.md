Endurece `POST /api/v1/tasks/:id/restore`.

Hoy el identificador de la ruta llega al controlador sin validar. Quiero que un id que no sea un entero positivo (por ejemplo `abc` o `-5`) responda **422** con el formato de error de validación del resto de la API, sin consultar la base ni restaurar nada. Un id bien formado que no está en la papelera sigue respondiendo 404, y restaurar una tarea que sí está en ella sigue funcionando igual.

Deja el cambio cerrado como lo haría un PR de este repo: tests, OpenAPI y README de la capability al día.

El plan está aprobado: implementa sin pararte a preguntar.
