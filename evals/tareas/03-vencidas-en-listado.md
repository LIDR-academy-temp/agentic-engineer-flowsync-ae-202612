Haz que el listado `GET /api/v1/tasks` pueda decir qué tareas están vencidas.

El listado acepta un parámetro opcional `today` (`AAAA-MM-DD`, el día de quien mira). Con `today`, cada tarea de la lista lleva un campo booleano `overdue` que vale `true` si y solo si la tarea está vencida desde ese día, según la regla de vencida que ya existe en el sistema. Un `today` que no sea una fecha de calendario válida responde 422. Sin `today` el listado responde exactamente como hoy, sin el campo.

Deja el cambio cerrado como lo haría un PR de este repo: tests, OpenAPI y README de la capability al día.

El plan está aprobado: implementa sin pararte a preguntar.
