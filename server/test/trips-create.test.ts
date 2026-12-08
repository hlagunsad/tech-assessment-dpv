import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { scalar } from './helpers/testDb.js'
import { expectError, seedRoutes, testApp, type TestApp } from './helpers/testApp.js'

let t: TestApp
let info: MockInstance<typeof console.info>
beforeEach(async () => {
  t = await testApp()
  info = vi.spyOn(console, 'info').mockImplementation(() => {})
})
afterEach(() => {
  info.mockRestore()
})

const routeA = seedRoutes[0]!

/** A trip the API should accept. Tests change one field at a time. */
function validTrip(overrides: Record<string, unknown> = {}) {
  return {
    tripDate: '2026-12-20',
    routeId: routeA.id,
    driverName: 'Sam Rivera',
    passengers: 40,
    revenue: '1200.50',
    operatingCost: 800,
    ...overrides,
  }
}

const post = (body: unknown, who = t.admin) => request(t.app).post('/api/trips').set(who).send(body as object)
const tripCount = async () => Number(await scalar(t.db, 'select count(*) from trips'))

/** The JSON log lines the server wrote for one kind of event. */
function logged(event: string): Record<string, unknown>[] {
  return info.mock.calls
    .map(([line]) => JSON.parse(String(line)) as Record<string, unknown>)
    .filter((entry) => entry.event === event)
}

describe('POST /api/trips: a valid trip', () => {
  it('is saved with the next trip code and returned with its route name', async () => {
    const res = await post(validTrip())

    expect(res.status).toBe(201)
    expect(res.body.trip).toMatchObject({
      tripCode: 'TRP-0016',
      tripDate: '2026-12-20',
      routeId: routeA.id,
      routeName: routeA.name,
      driverName: 'Sam Rivera',
      passengers: 40,
      revenue: '1200.50',
      operatingCost: '800.00',
      status: 'Scheduled',
    })
    expect(res.body.trip.id).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('then appears in the list', async () => {
    const created = await post(validTrip())
    const list = await request(t.app).get('/api/trips').set(t.viewer)

    expect(list.body.trips).toContainEqual(created.body.trip)
    expect(list.body.trips).toHaveLength(16)
  })

  it('accepts 0 passengers, 0 revenue and 0 operating cost', async () => {
    const res = await post(validTrip({ passengers: 0, revenue: 0, operatingCost: '0' }))

    expect(res.status).toBe(201)
    expect(res.body.trip).toMatchObject({ passengers: 0, revenue: '0.00', operatingCost: '0.00' })
  })

  it('takes the status it is given, and the largest amount allowed', async () => {
    const res = await post(validTrip({ status: 'Completed', revenue: '99999999.99' }))

    expect(res.status).toBe(201)
    expect(res.body.trip).toMatchObject({ status: 'Completed', revenue: '99999999.99' })
  })

  it('trims the driver name', async () => {
    const res = await post(validTrip({ driverName: '  Sam Rivera  ' }))

    expect(res.body.trip.driverName).toBe('Sam Rivera')
  })

  it('leaves one log line saying who added which trip', async () => {
    await post(validTrip())

    expect(logged('trip.created')).toEqual([{ event: 'trip.created', by: 'admin@example.test', tripCode: 'TRP-0016' }])
  })
})

const DATE = 'Enter a date as YYYY-MM-DD.'
const ROUTE = 'Choose a route.'
const DRIVER = "Enter the driver's name (up to 100 characters)."
const PASSENGERS = 'Enter a whole number from 0 to 100.'
const MONEY = 'Enter an amount of 0 or more, with at most 2 decimals.'
const STATUS = 'Choose Scheduled, Completed or Cancelled.'

describe('POST /api/trips: each rule is refused with 400 and the field named', () => {
  it.each([
    ['tripDate', 'missing', undefined, DATE],
    ['tripDate', 'not a date', 'next tuesday', DATE],
    ['tripDate', 'an impossible date', '2026-02-30', DATE],
    ['tripDate', 'a date with a time', '2026-12-20T10:00:00Z', DATE],
    ['routeId', 'missing', undefined, ROUTE],
    ['routeId', 'not an id', 'route-a', ROUTE],
    ['driverName', 'missing', undefined, DRIVER],
    ['driverName', 'blank', '   ', DRIVER],
    ['driverName', '101 characters', 'x'.repeat(101), DRIVER],
    ['passengers', 'missing', undefined, PASSENGERS],
    ['passengers', 'fractional', 2.5, PASSENGERS],
    ['passengers', 'negative', -1, PASSENGERS],
    ['passengers', 'over 100', 101, PASSENGERS],
    ['passengers', 'text', '40', PASSENGERS],
    ['revenue', 'missing', undefined, MONEY],
    ['revenue', 'negative', -5, MONEY],
    ['revenue', 'negative text', '-5.00', MONEY],
    ['revenue', '3 decimals', '10.005', MONEY],
    ['revenue', 'too large', '100000000.00', MONEY],
    ['revenue', 'not a number', 'ten', MONEY],
    ['revenue', 'a float with rounding noise', 0.1 + 0.2, MONEY],
    ['operatingCost', 'missing', undefined, MONEY],
    ['operatingCost', 'negative', -0.01, MONEY],
    ['operatingCost', 'in exponent form', 1e21, MONEY],
    ['status', 'unknown', 'Done', STATUS],
  ])('%s %s', async (field, _label, value, message) => {
    const body: Record<string, unknown> = validTrip({ [field]: value })
    if (value === undefined) delete body[field]

    const fields = expectError(await post(body), 400, 'VALIDATION_ERROR')

    expect(fields).toEqual({ [field]: message })
    expect(await tripCount()).toBe(15)
  })

  it('names every wrong field at once', async () => {
    const res = await post(validTrip({ revenue: -1, passengers: 1.5, driverName: '' }))

    expect(Object.keys(expectError(res, 400, 'VALIDATION_ERROR')!).sort()).toEqual(['driverName', 'passengers', 'revenue'])
  })

  it('refuses a route id that is not in the routes table', async () => {
    const res = await post(validTrip({ routeId: '10000000-0000-4000-8000-000000000099' }))

    expect(expectError(res, 400, 'VALIDATION_ERROR')).toEqual({ routeId: 'No route with this id.' })
    expect(await tripCount()).toBe(15)
  })

  it('refuses fields the caller may not set, such as id and tripCode', async () => {
    const res = await post(validTrip({ id: '20000000-0000-4000-8000-000000000001', tripCode: 'TRP-9999' }))

    expect(expectError(res, 400, 'VALIDATION_ERROR')).toEqual({
      id: 'This field cannot be set.',
      tripCode: 'This field cannot be set.',
    })
    expect(await tripCount()).toBe(15)
  })

  it('refuses an array as the body, naming the body', async () => {
    const res = await post([validTrip()])

    expect(expectError(res, 400, 'VALIDATION_ERROR')).toEqual({ body: 'Send the trip as a JSON object.' })
  })

  it('refuses no body at all, naming the body', async () => {
    const res = await request(t.app).post('/api/trips').set(t.admin)

    expect(expectError(res, 400, 'VALIDATION_ERROR')).toEqual({ body: 'Send the trip as a JSON object.' })
  })

  // Express's JSON reader only accepts objects and arrays, so a bare string never reaches the rules:
  // it gets the reader's own "not valid JSON" 400.
  it('refuses a bare JSON string with a plain 400', async () => {
    const res = await request(t.app).post('/api/trips').set(t.admin).set('Content-Type', 'application/json').send('"a trip"')

    expectError(res, 400, 'VALIDATION_ERROR')
    expect(await tripCount()).toBe(15)
  })

  it('logs one line naming the refused fields, never their values', async () => {
    await post(validTrip({ revenue: -5, driverName: 'x'.repeat(101) }))

    const lines = logged('input.refused')
    expect(lines).toEqual([{ event: 'input.refused', method: 'POST', path: '/api/trips', fields: ['driverName', 'revenue'] }])
    expect(JSON.stringify(info.mock.calls)).not.toContain('xxxxxxxxxx')
  })
})

describe('POST /api/trips: who may add a trip', () => {
  it('refuses a Viewer with 403 and saves nothing, even with a valid trip', async () => {
    expectError(await post(validTrip(), t.viewer), 403, 'FORBIDDEN')
    expect(await tripCount()).toBe(15)
  })

  it('refuses a Viewer with 403 before checking the trip details', async () => {
    expectError(await post({ revenue: -1 }, t.viewer), 403, 'FORBIDDEN')
  })

  it('refuses a signed-out request with 401', async () => {
    expectError(await request(t.app).post('/api/trips').send(validTrip()), 401, 'UNAUTHENTICATED')
    expect(await tripCount()).toBe(15)
  })
})
