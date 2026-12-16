import User from '#models/user'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'

/**
 * La fecha de vencimiento es un día en texto también cuando se vuelve a leer de
 * la base de datos. La respuesta del `PUT` no basta para comprobarlo: devuelve
 * el valor que se acaba de asignar en memoria, no el que entrega el driver.
 */
test.group('Tasks | fecha de vencimiento leída de la base', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('al releer la tarea, la fecha llega como día y una pasada está vencida', async ({
    client,
    assert,
  }) => {
    await User.create({ fullName: null, email: 'dia@example.com', password: 'secreto123' })

    const login = await client
      .post('/api/v1/auth/login')
      .json({ email: 'dia@example.com', password: 'secreto123' })
    const authorization = `Bearer ${login.body().data.token}`

    const creada = await client
      .post('/api/v1/tasks')
      .header('Authorization', authorization)
      .json({ title: 'Revisar el informe' })
    const { id } = creada.body().data as { id: number }

    await client
      .put(`/api/v1/tasks/${id}/due-date`)
      .header('Authorization', authorization)
      .json({ today: '2026-08-20', dueDate: '2026-08-01' })

    const releida = await client
      .get(`/api/v1/tasks/${id}`)
      .qs({ today: '2026-08-20' })
      .header('Authorization', authorization)

    releida.assertStatus(200)
    const { data } = releida.body() as { data: { dueDate: string; isOverdue: boolean } }
    assert.equal(data.dueDate, '2026-08-01')
    assert.isTrue(data.isOverdue)
  })
})
