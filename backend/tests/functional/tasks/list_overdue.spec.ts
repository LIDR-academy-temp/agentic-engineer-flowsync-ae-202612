import User from '#models/user'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'

/**
 * Requisito «La lista informa de las vencidas solo si se indica el día» de
 * `openspec/specs/tasks/spec.md`. Un test por scenario, todo por HTTP.
 */
test.group('Tasks | vencidas en la lista', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  const HOY = '2026-08-13'
  const AYER = '2026-08-12'
  const MAÑANA = '2026-08-14'
  const CLAVES = ['id', 'title', 'status', 'assignee', 'createdAt', 'updatedAt']

  const con = (token: string) => ({ Authorization: `Bearer ${token}` })

  async function sesion(client: any) {
    const email = 'ada@example.com'
    await User.create({ fullName: 'Ada Lovelace', email, password: 'secreto123' })
    const login = await client.post('/api/v1/auth/login').json({ email, password: 'secreto123' })

    return login.body().data.token as string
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
      .json({ dueDate, today: HOY })
    fechada.assertStatus(200)

    if (status) {
      const cambiada = await client
        .patch(`/api/v1/tasks/${id}/status`)
        .headers(con(token))
        .json({ status })
      cambiada.assertStatus(200)
    }
  }

  async function listar(client: any, token: string, query: Record<string, string> = {}) {
    const response = await client.get('/api/v1/tasks').qs(query).headers(con(token))
    response.assertStatus(200)

    return response.body().data as Array<Record<string, unknown>>
  }

  const vencidas = (tareas: Array<Record<string, unknown>>) =>
    Object.fromEntries(tareas.map((tarea) => [tarea.title, tarea.overdue]))

  test('con día de referencia, solo las de fecha anterior están vencidas', async ({
    client,
    assert,
  }) => {
    const token = await sesion(client)
    await crearTarea(client, token, 'ayer', AYER)
    await crearTarea(client, token, 'en curso', AYER, 'in_progress')
    await crearTarea(client, token, 'hoy', HOY)
    await crearTarea(client, token, 'mañana', MAÑANA)
    await crearTarea(client, token, 'sin fecha', null)

    assert.deepEqual(vencidas(await listar(client, token, { today: HOY })), {
      'ayer': true,
      'en curso': true,
      'hoy': false,
      'mañana': false,
      'sin fecha': false,
    })
  })

  test('una hecha con la fecha pasada no está vencida', async ({ client, assert }) => {
    const token = await sesion(client)
    await crearTarea(client, token, 'hecha', AYER, 'done')

    const tareas = await listar(client, token, { status: 'done', today: HOY })

    assert.deepEqual(vencidas(tareas), { hecha: false })
  })

  test('sin día de referencia llegan los datos de siempre', async ({ client, assert }) => {
    const token = await sesion(client)
    await crearTarea(client, token, 'ayer', AYER)

    const [tarea] = await listar(client, token)

    assert.sameMembers(Object.keys(tarea), CLAVES)
  })

  test('la lista calla la fecha aunque se indique el día', async ({ client, assert }) => {
    const token = await sesion(client)
    await crearTarea(client, token, 'ayer', AYER)

    const [tarea] = await listar(client, token, { today: HOY })

    assert.sameMembers(Object.keys(tarea), [...CLAVES, 'overdue'])
  })

  test('un día que no vale es un 422 sobre today y sin tareas', async ({ client, assert }) => {
    const token = await sesion(client)
    await crearTarea(client, token, 'ayer', AYER)

    for (const today of ['', '2026-02-31', '13/08/2026', 'hoy']) {
      const response = await client.get('/api/v1/tasks').qs({ today }).headers(con(token))

      response.assertStatus(422)
      assert.equal((response.body() as any).errors[0].field, 'today')
      assert.notProperty(response.body(), 'data')
    }
  })
})
