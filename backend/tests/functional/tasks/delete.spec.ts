import User from '#models/user'
import Task from '#models/task'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'

/**
 * Borrar una tarea: `DELETE /api/v1/tasks/:id`. Cada grupo cubre un requisito
 * de `openspec/specs/tasks/spec.md`, con un test por scenario.
 *
 * Es la única operación irreversible del producto, así que casi todos los
 * tests comprueban lo que NO debe pasar: que no quede rastro de la tarea, que
 * no se lleve otras por delante, que llegar tarde no parezca un fallo y que
 * sin sesión no se borre nada.
 */

const PASSWORD = 'secreto123'
const DIA_DE_REFERENCIA = '2026-08-20'

/** Crea una cuenta y devuelve su token. */
async function cuenta(client: any, email: string) {
  await User.create({ fullName: 'Ada Lovelace', email, password: PASSWORD })

  const login = await client.post('/api/v1/auth/login').json({ email, password: PASSWORD })
  login.assertStatus(200)

  return login.body().data.token as string
}

/** Crea una tarea a nombre de la cuenta dueña del token y devuelve su id. */
async function tarea(client: any, token: string, title = 'Revisar el informe') {
  const creada = await client
    .post('/api/v1/tasks')
    .header('Authorization', `Bearer ${token}`)
    .json({ title })
  creada.assertStatus(201)

  return creada.body().data.id as number
}

function borrar(client: any, token: string, id: number) {
  return client.delete(`/api/v1/tasks/${id}`).header('Authorization', `Bearer ${token}`)
}

/** Los ids de la lista, sin acotar o acotada por un estado. */
async function idsDeLaLista(client: any, token: string, status?: string) {
  const request = client.get('/api/v1/tasks').header('Authorization', `Bearer ${token}`)
  const lista = await (status ? request.qs({ status }) : request)
  lista.assertStatus(200)

  return (lista.body().data as { id: number }[]).map((t) => t.id)
}

/**
 * Requisito «Borrado de cualquier tarea».
 */
test.group('Tasks | borrar · borrado de cualquier tarea', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('borrar una tarea responde 204 sin cuerpo y la saca de la lista', async ({
    client,
    assert,
  }) => {
    const token = await cuenta(client, 'ada@example.com')
    const id = await tarea(client, token)

    const respuesta = await borrar(client, token, id)

    respuesta.assertStatus(204)
    assert.isEmpty(respuesta.text())
    assert.notInclude(await idsDeLaLista(client, token), id)
  })

  test('una tarea borrada desaparece también para otra cuenta', async ({ client, assert }) => {
    const ada = await cuenta(client, 'ada@example.com')
    const grace = await cuenta(client, 'grace@example.com')
    const id = await tarea(client, ada)

    assert.include(await idsDeLaLista(client, grace), id)

    const respuesta = await borrar(client, ada, id)
    respuesta.assertStatus(204)

    assert.notInclude(await idsDeLaLista(client, grace), id)
  })

  test('se puede borrar una tarea de otra persona sin ningún permiso extra', async ({
    client,
    assert,
  }) => {
    const ada = await cuenta(client, 'ada@example.com')
    const grace = await cuenta(client, 'grace@example.com')
    const deAda = await tarea(client, ada)

    const respuesta = await borrar(client, grace, deAda)

    respuesta.assertStatus(204)
    assert.isNull(await Task.find(deAda))
  })

  test('borrar una tarea no toca las demás', async ({ client, assert }) => {
    const token = await cuenta(client, 'ada@example.com')
    const aBorrar = await tarea(client, token, 'Esta sobra')
    const otra = await tarea(client, token, 'Esta se queda')

    // La que se queda, con algo más que los valores por defecto, para que
    // «sigue igual» compruebe de verdad el estado y la fecha.
    await client
      .patch(`/api/v1/tasks/${otra}/status`)
      .header('Authorization', `Bearer ${token}`)
      .json({ status: 'in_progress' })
    await client
      .put(`/api/v1/tasks/${otra}/due-date`)
      .header('Authorization', `Bearer ${token}`)
      .json({ dueDate: '2026-09-01', today: DIA_DE_REFERENCIA })

    const antes = await client
      .get(`/api/v1/tasks/${otra}`)
      .qs({ today: DIA_DE_REFERENCIA })
      .header('Authorization', `Bearer ${token}`)

    const respuesta = await borrar(client, token, aBorrar)
    respuesta.assertStatus(204)

    const despues = await client
      .get(`/api/v1/tasks/${otra}`)
      .qs({ today: DIA_DE_REFERENCIA })
      .header('Authorization', `Bearer ${token}`)

    despues.assertStatus(200)
    assert.deepEqual(despues.body().data, antes.body().data)
    assert.equal(despues.body().data.status, 'in_progress')
    assert.equal(despues.body().data.dueDate, '2026-09-01')
  })
})

/**
 * Requisito «El borrado es definitivo».
 *
 * Scenario «No hay papelera»: comprobado con `node ace list:routes` al
 * implementar. Bajo `/api/v1/tasks` solo existen `GET /`, `POST /`,
 * `GET /:id`, `DELETE /:id`, `PATCH /:id/status` y `PUT /:id/due-date`:
 * ninguna ruta recupera una tarea ni lista las borradas. El borrado es físico
 * y no hay columna `deleted_at`, así que tampoco hay nada que recuperar. Lo
 * que sí se sujeta aquí es la consecuencia observable: la tarea no vuelve por
 * ningún camino de lectura.
 */
test.group('Tasks | borrar · el borrado es definitivo', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('una tarea borrada no se puede consultar', async ({ client }) => {
    const token = await cuenta(client, 'ada@example.com')
    const id = await tarea(client, token)
    await borrar(client, token, id)

    const suelta = await client
      .get(`/api/v1/tasks/${id}`)
      .qs({ today: DIA_DE_REFERENCIA })
      .header('Authorization', `Bearer ${token}`)

    suelta.assertStatus(404)
  })

  test('no hay papelera: la tarea no vuelve en ninguna lista', async ({ client, assert }) => {
    const token = await cuenta(client, 'ada@example.com')
    const id = await tarea(client, token)
    await borrar(client, token, id)

    assert.notInclude(await idsDeLaLista(client, token), id)
    for (const status of ['pending', 'in_progress', 'done']) {
      assert.notInclude(await idsDeLaLista(client, token, status), id)
    }
    assert.isNull(await Task.find(id))
  })

  test('borrar no es marcar como hecha', async ({ client, assert }) => {
    const token = await cuenta(client, 'ada@example.com')
    const hecha = await tarea(client, token, 'Ya está')
    const borrada = await tarea(client, token, 'Ya no tiene sentido')

    await client
      .patch(`/api/v1/tasks/${hecha}/status`)
      .header('Authorization', `Bearer ${token}`)
      .json({ status: 'done' })
    await borrar(client, token, borrada)

    const enHecho = await idsDeLaLista(client, token, 'done')

    assert.include(enHecho, hecha)
    assert.notInclude(enHecho, borrada)
    assert.notInclude(await idsDeLaLista(client, token), borrada)
  })
})

/**
 * Requisito «Borrar una tarea que ya no existe».
 */
test.group('Tasks | borrar · una tarea que ya no existe', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('borrar dos veces responde 404 y no cambia nada más', async ({ client, assert }) => {
    const ada = await cuenta(client, 'ada@example.com')
    const grace = await cuenta(client, 'grace@example.com')
    const id = await tarea(client, ada, 'La borra Ada')
    const otra = await tarea(client, ada, 'Esta se queda')

    const primero = await borrar(client, ada, id)
    primero.assertStatus(204)

    // Grace la tenía a la vista y llega tarde.
    const segundo = await borrar(client, grace, id)

    segundo.assertStatus(404)
    assert.isBelow(segundo.status(), 500)
    assert.include(await idsDeLaLista(client, ada), otra)
  })

  test('un identificador que no corresponde a ninguna tarea responde 404', async ({
    client,
    assert,
  }) => {
    const token = await cuenta(client, 'ada@example.com')
    const otra = await tarea(client, token)
    const inexistente = otra + 1000

    const respuesta = await borrar(client, token, inexistente)

    respuesta.assertStatus(404)
    assert.include(await idsDeLaLista(client, token), otra)
  })
})

/**
 * Requisito «Las tareas exigen sesión», scenario «Borrar sin haber entrado».
 * La sesión la pone el grupo de rutas y no la acción: este test es lo que
 * avisa si la ruta acaba fuera de ese grupo, que no daría ningún error de
 * compilación.
 */
test.group('Tasks | borrar · exige sesión', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('sin token válido responde 401 y la tarea sigue existiendo', async ({ client, assert }) => {
    const token = await cuenta(client, 'ada@example.com')
    const id = await tarea(client, token)

    const sinCabecera = await client.delete(`/api/v1/tasks/${id}`)
    const conTokenFalso = await client
      .delete(`/api/v1/tasks/${id}`)
      .header('Authorization', 'Bearer token-que-no-existe')

    sinCabecera.assertStatus(401)
    conTokenFalso.assertStatus(401)
    assert.isNotNull(await Task.find(id))
    assert.include(await idsDeLaLista(client, token), id)
  })
})
