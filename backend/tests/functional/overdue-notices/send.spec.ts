import User from '#models/user'
import env from '#start/env'
import { test } from '@japa/runner'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { IncomingHttpHeaders, Server } from 'node:http'
import type { Job } from '@adonisjs/queue'
import testUtils from '@adonisjs/core/services/test_utils'

/**
 * Requisito «El envío llega al webhook con reintentos e idempotencia» de
 * `openspec/changes/add-overdue-webhook-notice/specs/overdue-notices/spec.md`.
 * Un test por scenario. El webhook es un servidor local y la entrada es el job.
 *
 * El job se importa dentro de cada test, para que cada uno falle por separado
 * sin tumbar el resto de la suite.
 */
test.group('Overdue notices | envío', (group) => {
  // Lejos del reloj real a propósito: el día que cuenta es el del envío.
  const DIA = '2026-08-13'
  const AYER = '2026-08-12'
  const MAÑANA = '2026-08-14'

  type Peticion = { method?: string; headers: IncomingHttpHeaders; body: string }

  let peticiones: Peticion[] = []
  // `null` es «no contesta nunca».
  let respuesta: number | null = 200
  let servidor: Server

  group.each.setup(() => testUtils.db().withGlobalTransaction())

  group.each.setup(async () => {
    peticiones = []
    respuesta = 200
    const webhookPrevio = env.get('OVERDUE_WEBHOOK_URL')

    servidor = createServer((request, response) => {
      const trozos: Buffer[] = []
      request.on('data', (trozo) => trozos.push(trozo))
      request.on('end', () => {
        peticiones.push({
          method: request.method,
          headers: request.headers,
          body: Buffer.concat(trozos).toString('utf8'),
        })
        if (respuesta !== null) response.writeHead(respuesta).end()
      })
    })
    await new Promise<void>((resolve) => servidor.listen(0, '127.0.0.1', resolve))
    const { port } = servidor.address() as AddressInfo
    env.set('OVERDUE_WEBHOOK_URL', `http://127.0.0.1:${port}/webhook`)

    return async () => {
      env.set('OVERDUE_WEBHOOK_URL', webhookPrevio ?? '')
      servidor.closeAllConnections()
      await new Promise((resolve) => servidor.close(resolve))
    }
  })

  const con = (token: string) => ({ Authorization: `Bearer ${token}` })

  async function persona(client: any, email: string, fullName: string) {
    const user = await User.create({ fullName, email, password: 'secreto123' })
    const login = await client.post('/api/v1/auth/login').json({ email, password: 'secreto123' })

    return { id: user.id, email, fullName, token: login.body().data.token as string }
  }

  async function crearTarea(
    client: any,
    token: string,
    title: string,
    dueDate: string | null,
    status?: 'in_progress' | 'done'
  ) {
    const creada = await client.post('/api/v1/tasks').headers(con(token)).json({ title })
    creada.assertStatus(201)
    const id = creada.body().data.id as number

    const fechada = await client
      .put(`/api/v1/tasks/${id}/due-date`)
      .headers(con(token))
      .json({ dueDate, today: DIA })
    fechada.assertStatus(200)

    if (status) await cambiarEstado(client, token, id, status)

    return id
  }

  async function cambiarEstado(client: any, token: string, id: number, status: string) {
    const cambiada = await client
      .patch(`/api/v1/tasks/${id}/status`)
      .headers(con(token))
      .json({ status })
    cambiada.assertStatus(200)
  }

  async function borrarTarea(client: any, token: string, id: number) {
    const borrada = await client.delete(`/api/v1/tasks/${id}`).headers(con(token))
    borrada.assertStatus(200)
  }

  /** Ejecuta el envío de una persona y un día, como lo haría el worker. */
  async function enviar(userId: number, day: string = DIA) {
    const { default: SendOverdueNotice } = await import('#jobs/send_overdue_notice')

    const context: Parameters<Job['$hydrate']>[1] = {
      jobId: 'test-send',
      name: 'SendOverdueNotice',
      attempt: 1,
      queue: 'default',
      priority: 5,
      acquiredAt: new Date(),
      stalledCount: 0,
    }
    const job = new SendOverdueNotice()
    job.$hydrate({ userId, day }, context)
    await job.execute()
  }

  const clave = (peticion: Peticion) => peticion.headers['idempotency-key']

  test('Contenido del envío | solo las vencidas suyas, sin email y con la clave', async ({
    client,
    assert,
  }) => {
    const ada = await persona(client, 'ada@example.com', 'Ada Lovelace')
    const grace = await persona(client, 'grace@example.com', 'Grace Hopper')
    const deAyer = await crearTarea(client, ada.token, 'de ayer', AYER)
    const enCurso = await crearTarea(client, ada.token, 'en curso', '2026-08-01', 'in_progress')
    await crearTarea(client, ada.token, 'de hoy', DIA)
    await crearTarea(client, ada.token, 'de mañana', MAÑANA)
    await crearTarea(client, ada.token, 'sin fecha', null)
    await crearTarea(client, ada.token, 'hecha', AYER, 'done')
    const borrada = await crearTarea(client, ada.token, 'borrada', AYER)
    await borrarTarea(client, ada.token, borrada)
    await crearTarea(client, grace.token, 'de otra persona', AYER)

    await enviar(ada.id)

    assert.lengthOf(peticiones, 1)
    const [peticion] = peticiones
    assert.equal(peticion.method, 'POST')
    assert.include(peticion.headers['content-type'], 'application/json')
    assert.equal(clave(peticion), `overdue-${ada.id}-${DIA}`)
    assert.notInclude(peticion.body, ada.email)

    const cuerpo = JSON.parse(peticion.body)
    cuerpo.tasks.sort((a: { id: number }, b: { id: number }) => a.id - b.id)
    assert.deepEqual(cuerpo, {
      date: DIA,
      assignee: { id: ada.id, fullName: ada.fullName },
      tasks: [
        { id: deAyer, title: 'de ayer', dueDate: AYER },
        { id: enCurso, title: 'en curso', dueDate: '2026-08-01' },
      ],
    })
  })

  test('Clave por responsable y día | se repite solo si coinciden ambos', async ({
    client,
    assert,
  }) => {
    const ada = await persona(client, 'ada@example.com', 'Ada Lovelace')
    const grace = await persona(client, 'grace@example.com', 'Grace Hopper')
    await crearTarea(client, ada.token, 'de Ada', AYER)
    await crearTarea(client, grace.token, 'de Grace', AYER)

    await enviar(ada.id)
    await enviar(ada.id)
    await enviar(ada.id, MAÑANA)
    await enviar(grace.id)

    assert.deepEqual(peticiones.map(clave), [
      `overdue-${ada.id}-${DIA}`,
      `overdue-${ada.id}-${DIA}`,
      `overdue-${ada.id}-${MAÑANA}`,
      `overdue-${grace.id}-${DIA}`,
    ])
  })

  test('Ya no quedan vencidas | el webhook no recibe nada', async ({ client, assert }) => {
    const ada = await persona(client, 'ada@example.com', 'Ada Lovelace')
    const hecha = await crearTarea(client, ada.token, 'se hará', AYER)
    const borrada = await crearTarea(client, ada.token, 'se borrará', AYER)

    // Control: mientras quedan vencidas, el envío sí llega.
    await enviar(ada.id)
    assert.lengthOf(peticiones, 1)
    peticiones = []

    await cambiarEstado(client, ada.token, hecha, 'done')
    await borrarTarea(client, ada.token, borrada)

    await enviar(ada.id)

    assert.lengthOf(peticiones, 0)
  })

  test('El webhook responde con error | un 500 hace fallar el envío', async ({
    client,
    assert,
  }) => {
    const ada = await persona(client, 'ada@example.com', 'Ada Lovelace')
    await crearTarea(client, ada.token, 'de ayer', AYER)

    // Control: con un 2xx el mismo envío termina bien.
    respuesta = 204
    await enviar(ada.id)
    assert.lengthOf(peticiones, 1)

    // El 404 sale del requisito: falla toda respuesta que no sea 2xx.
    for (const estado of [500, 404]) {
      peticiones = []
      respuesta = estado

      await assert.rejects(() => enviar(ada.id))
      assert.lengthOf(peticiones, 1)
    }
  })

  test('El webhook no responde | el envío falla a los 5 segundos', async ({ client, assert }) => {
    const ada = await persona(client, 'ada@example.com', 'Ada Lovelace')
    await crearTarea(client, ada.token, 'de ayer', AYER)
    // Control previo, que además deja cargado el job antes de cronometrar.
    await enviar(ada.id)
    peticiones = []
    respuesta = null

    const inicio = performance.now()
    await assert.rejects(() => enviar(ada.id))
    const transcurrido = performance.now() - inicio

    assert.lengthOf(peticiones, 1)
    assert.isAtLeast(transcurrido, 4500)
    assert.isAtMost(transcurrido, 8000)
  }).timeout(15000)

  test('Reintentos con espera creciente | 3 como máximo, a 30, 60 y 120 s', async ({ assert }) => {
    const { default: SendOverdueNotice } = await import('#jobs/send_overdue_notice')

    assert.equal(SendOverdueNotice.options.maxRetries, 3)

    const espera = SendOverdueNotice.options.retry!.backoff!()
    assert.deepEqual(
      [1, 2, 3].map((intento) => espera.calculateDelay(intento)),
      [30_000, 60_000, 120_000]
    )
  })
})
