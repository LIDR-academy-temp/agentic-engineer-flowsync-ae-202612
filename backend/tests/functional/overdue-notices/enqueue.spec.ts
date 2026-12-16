import User from '#models/user'
import env from '#start/env'
import { Settings } from 'luxon'
import { test } from '@japa/runner'
import { QueueManager, Schedule } from '@adonisjs/queue'
import testUtils from '@adonisjs/core/services/test_utils'

/**
 * Requisito «Cada día se encola un aviso por responsable con tareas vencidas» de
 * `openspec/changes/add-overdue-webhook-notice/specs/overdue-notices/spec.md`.
 * Un test por scenario. Los datos se preparan por HTTP y la entrada es el job.
 *
 * Los módulos que aún no existen se importan dentro de cada test, para que cada
 * uno falle por separado sin tumbar el resto de la suite.
 */
test.group('Overdue notices | encolado', (group) => {
  const HOY = '2026-08-13'
  const AYER = '2026-08-12'
  const MAÑANA = '2026-08-14'
  // Las 08:00 de Madrid del día de referencia.
  const HORA_DEL_AVISO = '2026-08-13T06:00:00Z'
  const WEBHOOK = 'http://127.0.0.1:9/webhook'

  group.each.setup(() => testUtils.db().withGlobalTransaction())

  group.each.setup(() => {
    const relojReal = Settings.now
    const webhookPrevio = env.get('OVERDUE_WEBHOOK_URL')
    env.set('OVERDUE_WEBHOOK_URL', WEBHOOK)

    return () => {
      QueueManager.restore()
      Settings.now = relojReal
      env.set('OVERDUE_WEBHOOK_URL', webhookPrevio ?? '')
    }
  })

  const con = (token: string) => ({ Authorization: `Bearer ${token}` })

  async function persona(client: any, email: string, fullName: string) {
    const user = await User.create({ fullName, email, password: 'secreto123' })
    const login = await client.post('/api/v1/auth/login').json({ email, password: 'secreto123' })

    return { id: user.id, token: login.body().data.token as string }
  }

  async function crearTarea(
    client: any,
    token: string,
    dueDate: string | null,
    status?: 'in_progress' | 'done'
  ) {
    const creada = await client
      .post('/api/v1/tasks')
      .headers(con(token))
      .json({ title: 'Revisar el informe' })
    creada.assertStatus(201)
    const id = creada.body().data.id as number

    const fechada = await client
      .put(`/api/v1/tasks/${id}/due-date`)
      .headers(con(token))
      .json({ dueDate, today: HOY })
    fechada.assertStatus(200)

    if (status) {
      const cambiada = await client
        .patch(`/api/v1/tasks/${id}/status`)
        .headers(con(token))
        .json({ status })
      cambiada.assertStatus(200)
    }

    return id
  }

  /** Ejecuta el job diario a la hora indicada y devuelve la cola de mentira. */
  async function encolar(ahora: string = HORA_DEL_AVISO) {
    const { default: EnqueueOverdueNotices } = await import('#jobs/enqueue_overdue_notices')
    const fake = QueueManager.fake()
    Settings.now = () => Date.parse(ahora)

    const job = new EnqueueOverdueNotices()
    job.$hydrate(
      {},
      {
        jobId: 'test-enqueue',
        name: 'EnqueueOverdueNotices',
        attempt: 1,
        queue: 'default',
        priority: 5,
        acquiredAt: new Date(),
        stalledCount: 0,
      }
    )
    await job.execute()

    return fake
  }

  /** Lo encolado, ordenado por persona: el orden de los envíos no es parte del contrato. */
  const envios = (fake: ReturnType<typeof QueueManager.fake>) =>
    fake
      .getPushedJobs()
      .map(({ job }) => ({ name: job.name, payload: job.payload }))
      .sort((a, b) => a.payload.userId - b.payload.userId)

  const envioDe = (userId: number, day: string = HOY) => ({
    name: 'SendOverdueNotice',
    payload: { userId, day },
  })

  test('Un envío por responsable | dos personas, una con dos vencidas', async ({
    client,
    assert,
  }) => {
    const ada = await persona(client, 'ada@example.com', 'Ada Lovelace')
    const grace = await persona(client, 'grace@example.com', 'Grace Hopper')
    await crearTarea(client, ada.token, AYER)
    await crearTarea(client, ada.token, '2026-08-01', 'in_progress')
    await crearTarea(client, grace.token, AYER)

    const fake = await encolar()

    fake.assertPushedCount(2)
    assert.deepEqual(envios(fake), [envioDe(ada.id), envioDe(grace.id)])
  })

  test('Sin vencidas no hay aviso | sin fecha, de hoy o futuras', async ({ client, assert }) => {
    const ada = await persona(client, 'ada@example.com', 'Ada Lovelace')
    const grace = await persona(client, 'grace@example.com', 'Grace Hopper')
    await crearTarea(client, ada.token, null)
    await crearTarea(client, ada.token, HOY)
    await crearTarea(client, ada.token, MAÑANA)
    // Control: otra persona con una vencida sí recibe el suyo.
    await crearTarea(client, grace.token, AYER)

    const fake = await encolar()

    assert.deepEqual(envios(fake), [envioDe(grace.id)])
  })

  test('Hechas y borradas no cuentan | no generan envío', async ({ client, assert }) => {
    const ada = await persona(client, 'ada@example.com', 'Ada Lovelace')
    const grace = await persona(client, 'grace@example.com', 'Grace Hopper')
    await crearTarea(client, ada.token, AYER, 'done')
    const borrada = await crearTarea(client, ada.token, AYER)
    const borrado = await client.delete(`/api/v1/tasks/${borrada}`).headers(con(ada.token))
    borrado.assertStatus(200)
    // Control: otra persona con una vencida sí recibe el suyo.
    await crearTarea(client, grace.token, AYER)

    const fake = await encolar()

    assert.deepEqual(envios(fake), [envioDe(grace.id)])
  })

  test('El día es el de Madrid | a las 23:30 UTC ya es el día siguiente', async ({
    client,
    assert,
  }) => {
    const ada = await persona(client, 'ada@example.com', 'Ada Lovelace')
    await crearTarea(client, ada.token, '2026-08-12')

    const fake = await encolar('2026-08-12T23:30:00Z')

    assert.deepEqual(envios(fake), [envioDe(ada.id, '2026-08-13')])
  })

  test('Sin webhook no se encola | con vencidas y sin URL', async ({ client, assert }) => {
    const ada = await persona(client, 'ada@example.com', 'Ada Lovelace')
    await crearTarea(client, ada.token, AYER)

    env.set('OVERDUE_WEBHOOK_URL', '')
    const fake = await encolar()

    fake.assertNothingPushed()

    // Control: los mismos datos, con webhook, sí encolan.
    env.set('OVERDUE_WEBHOOK_URL', WEBHOOK)
    await encolar()

    assert.deepEqual(envios(fake), [envioDe(ada.id)])
  })

  test('Programación diaria | una sola, a las 08:00 de Europe/Madrid', async ({ assert }) => {
    // El fake va antes de importar: la programación se registra al importarse.
    QueueManager.fake()
    await import('#start/scheduler')

    const programaciones = await Schedule.list()
    assert.lengthOf(programaciones, 1)

    const programacion = await Schedule.find('overdue-notices')
    assert.isNotNull(programacion)
    assert.equal(programacion!.name, 'EnqueueOverdueNotices')
    assert.equal(programacion!.cronExpression, '0 8 * * *')
    assert.equal(programacion!.timezone, 'Europe/Madrid')
  })
})
