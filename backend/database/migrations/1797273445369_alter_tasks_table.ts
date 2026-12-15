import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  // CREATE INDEX CONCURRENTLY no puede ir dentro de una transacción.
  static disableTransactions = true

  async up() {
    // Solo las tareas abiertas y fuera de la papelera. INCLUDE (id) permite
    // contar las vencidas sin leer la tabla.
    this.schema.raw(`
      CREATE INDEX CONCURRENTLY tasks_open_assignee_due_date_index
      ON tasks (assignee_id, due_date) INCLUDE (id)
      WHERE deleted_at IS NULL AND status <> 'done'
    `)
  }

  async down() {
    this.schema.raw('DROP INDEX CONCURRENTLY IF EXISTS tasks_open_assignee_due_date_index')
  }
}
