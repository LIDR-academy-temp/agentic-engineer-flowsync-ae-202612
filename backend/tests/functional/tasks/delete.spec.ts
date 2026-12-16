import User from '#models/user'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'

/**
 * Requirement «Borrar una tarea la manda a la papelera» (change
 * `validate-task-delete-id`). Aquí solo está el scenario nuevo, «Identificador que no es
 * un número»; los otros seis se cubren en `trash.spec.ts`.
 */
test.group('Tasks | borrar con un identificador no válido', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  /** Texto, mezcla, decimal, cero, negativo y el primero que ya no cabe en el rango. */
  const NO_VALIDOS = ['abc', '12abc', '1.5', '0', '-5', '2147483648']

  /** Rastros de SQL, de una traza o de las dependencias, siempre en minúsculas. */
  const DETALLES_INTERNOS = ['select ', 'update ', 'delete from', 'stack', 'node_modules']

  async function cuenta(client: any, email: string) {
    await User.create({ fullName: 'Ada Lovelace', email, password: 'secreto123' })
    const login = await client.post('/api/v1/auth/login').json({ email, password: 'secreto123' })

    return login.body().data.token as string
  }

  const con = (token: string) => ({ Authorization: `Bearer ${token}` })

  test('Identificador que no es un número: 422 sobre `id`, sin detalles internos y sin borrar nada', async ({
    client,
    assert,
  }) => {
    const token = await cuenta(client, 'ada@example.com')

    const creada = await client
      .post('/api/v1/tasks')
      .headers(con(token))
      .json({ title: 'Revisar el informe' })
    creada.assertStatus(201)
    const { id: tareaId } = creada.body().data as { id: number }

    for (const id of NO_VALIDOS) {
      const response = await client.delete(`/api/v1/tasks/${id}`).headers(con(token))

      assert.equal(response.status(), 422, `estado al borrar «${id}»`)
      const { errors } = response.body() as { errors?: { field: string }[] }
      assert.equal(errors?.[0]?.field, 'id', `campo del error con «${id}»`)

      const cuerpo = response.text().toLowerCase()
      for (const detalle of DETALLES_INTERNOS) {
        assert.notInclude(cuerpo, detalle, `detalle interno en la respuesta a «${id}»`)
      }
    }

    // No se ha borrado nada: la tarea sigue en la lista y la papelera está vacía.
    const lista = await client.get('/api/v1/tasks').headers(con(token))
    lista.assertStatus(200)
    const { data: vivas } = lista.body() as { data: { id: number }[] }
    assert.include(
      vivas.map((tarea) => tarea.id),
      tareaId
    )

    const papelera = await client.get('/api/v1/tasks/trash').headers(con(token))
    papelera.assertStatus(200)
    assert.deepEqual(papelera.body().data, [])

    // Control positivo: con la misma cuenta, un identificador válido sí se borra.
    const borrada = await client.delete(`/api/v1/tasks/${tareaId}`).headers(con(token))
    borrada.assertStatus(200)
  })
})
