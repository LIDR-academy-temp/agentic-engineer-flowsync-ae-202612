import Task from '#models/task'
import User from '#models/user'
import env from '#start/env'
import logger from '@adonisjs/core/services/logger'
import { Job, exponentialBackoff } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'

interface SendOverdueNoticePayload {
  userId: number
  day: string
}

/**
 * Envía al webhook las tareas vencidas de una persona en un día. El payload no
 * lleva datos personales: el contenido se lee al enviar.
 */
export default class SendOverdueNotice extends Job<SendOverdueNoticePayload> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 3,
    // Por encima de los 5 s de espera al webhook, para que sea esa la que corte.
    timeout: '10s',
    retry: {
      backoff: exponentialBackoff({ baseDelay: '30s', multiplier: 2, jitter: false }),
    },
  }

  async execute() {
    const { userId, day } = this.payload

    const url = env.get('OVERDUE_WEBHOOK_URL')
    if (!url) {
      logger.warn({ userId, day }, 'Aviso de vencidas: sin OVERDUE_WEBHOOK_URL, no se envía')
      return
    }

    const tasks = await Task.overdueOn(day, userId)
    if (tasks.length === 0) return

    const assignee = await User.findOrFail(userId)

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': `overdue-${userId}-${day}`,
      },
      body: JSON.stringify({
        date: day,
        assignee: { id: assignee.id, fullName: assignee.fullName },
        tasks: tasks.map((task) => ({ id: task.id, title: task.title, dueDate: task.dueDay })),
      }),
      // Una redirección no es un 2xx, y los datos no se reenvían a otra dirección.
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    })
    await response.body?.cancel()

    if (!response.ok) {
      throw new Error(`El webhook ha respondido ${response.status}`)
    }
  }

  /** Agotados los reintentos, la cola descarta el envío: el log es el único rastro. */
  async failed(error: Error) {
    logger.error({ err: error, ...this.payload }, 'Aviso de vencidas: envío abandonado')
  }
}
