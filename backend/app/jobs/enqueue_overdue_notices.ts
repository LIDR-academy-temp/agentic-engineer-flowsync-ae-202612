import Task from '#models/task'
import env from '#start/env'
import logger from '@adonisjs/core/services/logger'
import { Job } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'
import { DateTime } from 'luxon'
import SendOverdueNotice from '#jobs/send_overdue_notice'

/**
 * El envío diario: encola un `SendOverdueNotice` por cada responsable con tareas
 * vencidas. La programación está en `start/scheduler.ts`.
 */
export default class EnqueueOverdueNotices extends Job<Record<string, never>> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 3,
  }

  async execute() {
    if (!env.get('OVERDUE_WEBHOOK_URL')) {
      logger.info('Aviso de vencidas: sin OVERDUE_WEBHOOK_URL, no se encola nada')
      return
    }

    // En un job no hay nadie mirando que diga qué día es: es el de Madrid.
    const day = DateTime.now().setZone('Europe/Madrid').toISODate()!
    const tasks = await Task.overdueOn(day)

    for (const userId of new Set(tasks.map((task) => task.assigneeId))) {
      // El `dedup` evita que haya dos envíos iguales en la cola a la vez. El día va
      // en la clave; el ttl solo tiene que cubrirlo entero, también el de 25 horas.
      await SendOverdueNotice.dispatch({ userId, day }).dedup({
        id: `overdue-${userId}-${day}`,
        ttl: '48h',
      })
    }
  }

  async failed(error: Error) {
    logger.error({ err: error }, 'Aviso de vencidas: no se ha podido encolar')
  }
}
