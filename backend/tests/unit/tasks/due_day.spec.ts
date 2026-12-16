import Task from '#models/task'
import { test } from '@japa/runner'
import { DateTime } from 'luxon'

/**
 * Tests de caracterización de `Task.dueDay`: fijan lo que hace hoy, también donde
 * parece un error. Si uno falla, el comportamiento ha cambiado; antes de tocar el
 * test hay que decidir si el cambio se quería.
 *
 * Lo que `overdue.spec.ts` ya recorre (la regla de vencida con texto y con `Date`)
 * no se repite aquí.
 */
test.group('Tasks | dueDay (caracterización)', () => {
  /** El tipo dice `string`; el cast deja probar lo que de verdad puede llegar. */
  function dueDay(value: unknown) {
    const task = new Task()
    task.dueDate = value as string
    return task.dueDay
  }

  /** Fecha local con el año tal cual: `new Date(5, 0, 1)` daría 1905. */
  function fecha(anio: number, mes: number, dia: number) {
    const date = new Date(2000, 0, 1)
    date.setFullYear(anio, mes - 1, dia)
    return date
  }

  test('sin fecha asignada o con null devuelve null', ({ assert }) => {
    assert.isNull(new Task().dueDay)
    assert.isNull(dueDay(undefined))
    assert.isNull(dueDay(null))
  })

  test('un texto se devuelve tal cual, sin comprobar que sea un día', ({ assert }) => {
    for (const texto of [
      '2026-08-13',
      '2026-8-1',
      '2026-02-31',
      '2026-08-13T23:00:00Z',
      'mañana',
    ]) {
      assert.strictEqual(dueDay(texto), texto)
    }
  })

  test('el texto vacío no se convierte en null', ({ assert }) => {
    assert.strictEqual(dueDay(''), '')
  })

  test('de un Date salen año, mes y día con ceros a la izquierda, sin la hora', ({ assert }) => {
    assert.equal(dueDay(new Date(2026, 0, 5)), '2026-01-05')
    assert.equal(dueDay(new Date(2026, 11, 31, 23, 59, 59, 999)), '2026-12-31')
  })

  test('el día del Date es el del huso del proceso, no el de UTC', ({ assert, cleanup }) => {
    const husoPrevio = process.env.TZ
    cleanup(() => {
      if (husoPrevio === undefined) delete process.env.TZ
      else process.env.TZ = husoPrevio
    })

    const instante = new Date('2026-08-12T23:30:00Z')

    process.env.TZ = 'UTC'
    assert.equal(dueDay(instante), '2026-08-12')

    process.env.TZ = 'Europe/Madrid'
    assert.equal(dueDay(instante), '2026-08-13')
  })

  test('los años de menos de cuatro cifras se rellenan y los de más no se recortan', ({
    assert,
  }) => {
    assert.equal(dueDay(fecha(5, 1, 1)), '0005-01-01')
    assert.equal(dueDay(fecha(12026, 1, 1)), '12026-01-01')
  })

  test('un año negativo sale con los ceros delante del signo', ({ assert }) => {
    assert.equal(dueDay(fecha(-5, 1, 1)), '00-5-01-01')
  })

  test('un Date no válido produce un texto con NaN, no null ni un error', ({ assert }) => {
    assert.equal(dueDay(new Date('no es una fecha')), '0NaN-NaN-NaN')
  })

  test('un valor que no es texto ni Date lanza TypeError', ({ assert }) => {
    assert.throws(() => dueDay(DateTime.fromISO('2026-08-13')), TypeError)
    assert.throws(() => dueDay(0), TypeError)
  })
})
