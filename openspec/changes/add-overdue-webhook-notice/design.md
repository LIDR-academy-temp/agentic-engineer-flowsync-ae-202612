## Decisions

- **`@adonisjs/queue` 0.6.x** con la base de datos: la 0.8 exige subir `@adonisjs/core`.
- **Un job por responsable**: cada envío reintenta por separado.
- **Idempotencia en la cabecera `Idempotency-Key`**: la entrega es «al menos una vez» y descartar repetidos es del receptor. El `dedup` de la cola evita además encolar dos veces lo mismo.
- **La cola guarda `userId` y día**, sin datos personales; el contenido se lee al enviar.
- **«Vencida»** sigue siendo `Task.isOverdueOn()`.
- **Día de referencia `Europe/Madrid`**: en un job no hay nadie mirando que lo diga.
- Las tablas de cola las define el paquete y no llevan `CHECK` propios.
