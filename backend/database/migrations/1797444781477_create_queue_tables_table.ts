import { BaseSchema } from '@adonisjs/lucid/schema'
import { QueueSchemaService } from '@adonisjs/queue'

/**
 * Tablas de la cola (`queue_jobs` y `queue_schedules`). Las define
 * `@adonisjs/queue`, que es quien las lee y las escribe: por eso no llevan `CHECK`
 * propios (convención 2). El de `queue_jobs.status` lo trae el paquete. No tienen
 * claves foráneas: la cola guarda `userId` dentro del payload.
 *
 * Va todo dentro de `defer` porque `QueueSchemaService` ejecuta al llamarlo: sin
 * él, un `--dry-run` crearía las tablas.
 */
export default class extends BaseSchema {
  async up() {
    this.defer(async (db) => {
      const queueSchema = new QueueSchemaService(db.getWriteClient())

      await queueSchema.createJobsTable()
      await queueSchema.createSchedulesTable()
    })
  }

  // Se pierden los envíos pendientes y la programación; esta última se vuelve a
  // registrar sola al arrancar el servidor web.
  async down() {
    this.defer(async (db) => {
      const queueSchema = new QueueSchemaService(db.getWriteClient())

      await queueSchema.dropSchedulesTable()
      await queueSchema.dropJobsTable()
    })
  }
}
