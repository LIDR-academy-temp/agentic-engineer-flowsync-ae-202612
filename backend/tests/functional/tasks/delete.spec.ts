import { test } from '@japa/runner'
import router from '@adonisjs/core/services/router'
import testUtils from '@adonisjs/core/services/test_utils'

/**
 * Borrado de una tarea. Cubre los scenarios de los cuatro requisitos que el
 * change `borrar-tarea` añade a `openspec/specs/tasks/spec.md`:
 * «Borrado de cualquier tarea», «El borrado no tiene vuelta atrás»,
 * «Borrar exige sesión iniciada» y «Borrar lo que ya no existe no es un fallo
 * del sistema».
 *
 * Cada test comprueba lo observable completo: el código, el cuerpo vacío y el
 * estado en el que queda la tarea, mirado por los caminos que existen para
 * leerla o tocarla.
 *
 * El grupo corre dentro de una transacción global: las suites functional
 * comparten `db.sqlite3` con el servidor de desarrollo, y un test que borra
 * sin ella destruiría datos reales.
 */
test.group('Tasks | borrar', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  // La tarea suelta exige el día de quien mira. Aquí no se prueba el
  // vencimiento: es solo el parámetro que hace falta para poder leerla.
  const DIA_DE_REFERENCIA = '2026-08-20'

  /** Registra una cuenta y devuelve su token. */
  async function cuenta(client: any, email: string): Promise<string> {
    const alta = await client.post('/api/v1/auth/signup').json({
      fullName: 'Persona de prueba',
      email,
      password: 'secreto123',
      passwordConfirmation: 'secreto123',
    })
    alta.assertStatus(200)

    return alta.body().data.token as string
  }

  async function crearTarea(client: any, token: string, title = 'Revisar el informe') {
    const creada = await client
      .post('/api/v1/tasks')
      .header('Authorization', `Bearer ${token}`)
      .json({ title })
    creada.assertStatus(201)

    return creada.body().data.id as number
  }

  async function ponerEstado(client: any, token: string, id: number, status: string) {
    const respuesta = await client
      .patch(`/api/v1/tasks/${id}/status`)
      .header('Authorization', `Bearer ${token}`)
      .json({ status })
    respuesta.assertStatus(200)
  }

  function borrar(client: any, token: string | null, id: number | string) {
    const peticion = client.delete(`/api/v1/tasks/${id}`)
    return token === null ? peticion : peticion.header('Authorization', `Bearer ${token}`)
  }

  /** Borra y comprueba el código en un solo paso, para los borrados que son solo preparación. */
  async function borrarYAfirmar(client: any, token: string, id: number, status: number) {
    const respuesta = await borrar(client, token, id)
    respuesta.assertStatus(status)
  }

  async function idsDeLaLista(client: any, token: string, status?: string): Promise<number[]> {
    const peticion = client.get('/api/v1/tasks').header('Authorization', `Bearer ${token}`)
    const lista = await (status ? peticion.qs({ status }) : peticion)
    lista.assertStatus(200)

    return lista.body().data.map((tarea: any) => tarea.id)
  }

  async function existe(client: any, token: string, id: number): Promise<boolean> {
    const respuesta = await client
      .get(`/api/v1/tasks/${id}`)
      .qs({ today: DIA_DE_REFERENCIA })
      .header('Authorization', `Bearer ${token}`)

    return respuesta.status() === 200
  }

  // ─── Borrado de cualquier tarea ───────────────────────────────────────────

  test('borrar una tarea existente responde 204 sin cuerpo y la saca de la lista', async ({
    client,
    assert,
  }) => {
    const token = await cuenta(client, 'ada@example.com')
    const id = await crearTarea(client, token)
    assert.include(await idsDeLaLista(client, token), id)

    const respuesta = await borrar(client, token, id)

    respuesta.assertStatus(204)
    assert.equal(respuesta.text(), '')
    assert.notInclude(await idsDeLaLista(client, token), id)
  })

  test('la tarea borrada desaparece para otra cuenta, en cualquier alcance', async ({
    client,
    assert,
  }) => {
    const ada = await cuenta(client, 'ada@example.com')
    const grace = await cuenta(client, 'grace@example.com')
    const pendiente = await crearTarea(client, ada, 'Pendiente')
    const hecha = await crearTarea(client, ada, 'Hecha')
    await ponerEstado(client, ada, hecha, 'done')

    await borrarYAfirmar(client, ada, pendiente, 204)
    await borrarYAfirmar(client, ada, hecha, 204)

    assert.notInclude(await idsDeLaLista(client, grace), pendiente)
    for (const status of ['pending', 'in_progress', 'done']) {
      const ids = await idsDeLaLista(client, grace, status)
      assert.notInclude(ids, pendiente)
      assert.notInclude(ids, hecha)
    }
  })

  test('se puede borrar una tarea ajena, sin ningún permiso especial', async ({
    client,
    assert,
  }) => {
    const ada = await cuenta(client, 'ada@example.com')
    const grace = await cuenta(client, 'grace@example.com')
    const deAda = await crearTarea(client, ada)

    const respuesta = await borrar(client, grace, deAda)

    respuesta.assertStatus(204)
    assert.isFalse(await existe(client, ada, deAda))
  })

  for (const status of ['pending', 'in_progress', 'done']) {
    test(`se puede borrar una tarea en estado ${status}`, async ({ client, assert }) => {
      const token = await cuenta(client, 'ada@example.com')
      const id = await crearTarea(client, token)
      await ponerEstado(client, token, id, status)

      const respuesta = await borrar(client, token, id)

      respuesta.assertStatus(204)
      assert.isFalse(await existe(client, token, id))
    })
  }

  // ─── El borrado no tiene vuelta atrás ─────────────────────────────────────

  test('una tarea borrada ya no se alcanza por ningún camino: los tres dan 404', async ({
    client,
  }) => {
    const token = await cuenta(client, 'ada@example.com')
    const id = await crearTarea(client, token)
    await borrarYAfirmar(client, token, id, 204)

    const suelta = await client
      .get(`/api/v1/tasks/${id}`)
      .qs({ today: DIA_DE_REFERENCIA })
      .header('Authorization', `Bearer ${token}`)
    const estado = await client
      .patch(`/api/v1/tasks/${id}/status`)
      .header('Authorization', `Bearer ${token}`)
      .json({ status: 'done' })
    const fecha = await client
      .put(`/api/v1/tasks/${id}/due-date`)
      .header('Authorization', `Bearer ${token}`)
      .json({ dueDate: '2026-09-01', today: DIA_DE_REFERENCIA })

    suelta.assertStatus(404)
    estado.assertStatus(404)
    fecha.assertStatus(404)
  })

  test('no existe ninguna operación de la API que recupere una tarea', async ({ assert }) => {
    // El scenario habla de «recorrer la API entera», y la API entera es la
    // tabla de rutas: se comprueba que las únicas rutas que tocan una tarea
    // son las que existen hoy, y que ninguna recupera ni restaura nada.
    const rutas = Object.values(router.toJSON()).flat() as Array<{
      pattern: string
      methods: string[]
    }>
    const deTareas = rutas
      .filter((ruta) => ruta.pattern.includes('/tasks'))
      .flatMap((ruta) =>
        ruta.methods.filter((m) => m !== 'HEAD').map((m) => `${m} ${ruta.pattern}`)
      )
      .sort()

    assert.deepEqual(deTareas, [
      'DELETE /api/v1/tasks/:id',
      'GET /api/v1/tasks',
      'GET /api/v1/tasks/:id',
      'PATCH /api/v1/tasks/:id/status',
      'POST /api/v1/tasks',
      'PUT /api/v1/tasks/:id/due-date',
    ])
    assert.isFalse(rutas.some((ruta) => /restor|recover|trash|undelete/i.test(ruta.pattern)))
  })

  test('borrar no es marcar como hecha: la hecha sigue consultable y la borrada no', async ({
    client,
    assert,
  }) => {
    const token = await cuenta(client, 'ada@example.com')
    const hecha = await crearTarea(client, token, 'Terminada')
    const borrada = await crearTarea(client, token, 'Sin sentido')
    await ponerEstado(client, token, hecha, 'done')

    await borrarYAfirmar(client, token, borrada, 204)

    const enHecho = await idsDeLaLista(client, token, 'done')
    assert.include(enHecho, hecha)
    assert.notInclude(enHecho, borrada)
    assert.isTrue(await existe(client, token, hecha))
    assert.isFalse(await existe(client, token, borrada))
  })

  test('borrar una tarea no toca las demás', async ({ client, assert }) => {
    const token = await cuenta(client, 'ada@example.com')
    const borrada = await crearTarea(client, token, 'Fuera')
    const queda = await crearTarea(client, token, 'Se queda')

    await borrarYAfirmar(client, token, borrada, 204)

    assert.deepEqual(await idsDeLaLista(client, token), [queda])
  })

  // ─── Borrar exige sesión iniciada ─────────────────────────────────────────

  test('sin token responde 401 y la tarea sigue existiendo', async ({ client, assert }) => {
    const token = await cuenta(client, 'ada@example.com')
    const id = await crearTarea(client, token)

    const respuesta = await borrar(client, null, id)

    respuesta.assertStatus(401)
    assert.isTrue(await existe(client, token, id))
  })

  test('con un token no válido responde 401 y la tarea sigue existiendo', async ({
    client,
    assert,
  }) => {
    const token = await cuenta(client, 'ada@example.com')
    const id = await crearTarea(client, token)

    const respuesta = await borrar(client, 'oat_inventado.nada', id)

    respuesta.assertStatus(401)
    assert.isTrue(await existe(client, token, id))
  })

  test('sin sesión no se distingue si la tarea existe: 401 también para un id inexistente', async ({
    client,
  }) => {
    const respuesta = await borrar(client, null, 999999)

    respuesta.assertStatus(401)
  })

  // ─── Borrar lo que ya no existe no es un fallo del sistema ────────────────

  test('un identificador que no corresponde a ninguna tarea da 404 y no cambia nada', async ({
    client,
    assert,
  }) => {
    const token = await cuenta(client, 'ada@example.com')
    const id = await crearTarea(client, token)

    const respuesta = await borrar(client, token, 999999)

    respuesta.assertStatus(404)
    assert.isTrue(await existe(client, token, id))

    // «La misma forma de error que el resto de rutas de tareas»: se compara
    // contra una ruta hermana con un identificador igual de inexistente, y no
    // contra una forma escrita a mano, porque el cuerpo del 404 depende del
    // modo (en desarrollo el handler lo detalla más que en producción).
    const hermana = await client
      .get('/api/v1/tasks/999999')
      .qs({ today: DIA_DE_REFERENCIA })
      .header('Authorization', `Bearer ${token}`)
    hermana.assertStatus(404)
    assert.deepEqual(Object.keys(respuesta.body()).sort(), Object.keys(hermana.body()).sort())
  })

  test('otra persona ya la había borrado: 204 la primera y 404 la segunda, nunca un 5xx', async ({
    client,
    assert,
  }) => {
    const ada = await cuenta(client, 'ada@example.com')
    const grace = await cuenta(client, 'grace@example.com')
    const id = await crearTarea(client, ada)

    const primera = await borrar(client, ada, id)
    const segunda = await borrar(client, grace, id)

    primera.assertStatus(204)
    segunda.assertStatus(404)
    assert.isBelow(segunda.status(), 500)
  })

  test('borrar dos veces seguidas con la misma cuenta da 204 y luego 404', async ({ client }) => {
    const token = await cuenta(client, 'ada@example.com')
    const id = await crearTarea(client, token)

    await borrarYAfirmar(client, token, id, 204)
    await borrarYAfirmar(client, token, id, 404)
  })
})
