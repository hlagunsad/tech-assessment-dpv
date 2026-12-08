import { describe, expect, it } from 'vitest'
import { emptyTripForm, tripFormSchema, type TripFormInput } from '@/lib/tripForm'

// The client's copy of the basic trip rules, so mistakes show before anything is sent.
// The server checks every rule again (server/src/schemas/trip.ts); it stays the source of truth.

const valid: TripFormInput = {
  tripDate: '2026-12-09',
  routeId: '0b7a9c1e-2f3d-4e5f-8a9b-1c2d3e4f5a6b',
  driverName: 'Mara Quinn',
  passengers: '12',
  revenue: '1140.75',
  operatingCost: '702.25',
  status: 'Scheduled',
}

/** Field → message, for each field the schema refuses. */
function errorsFor(changes: Partial<TripFormInput>) {
  const result = tripFormSchema.safeParse({ ...valid, ...changes })
  if (result.success) return {}
  return Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message]))
}

const MONEY = 'Enter an amount of 0 or more, with at most 2 decimals.'
const PASSENGERS = 'Enter a whole number from 0 to 100.'
const DRIVER = "Enter the driver's name (up to 100 characters)."

describe('tripFormSchema accepts', () => {
  it('a valid trip, giving passengers as a number and money as exact text', () => {
    expect(tripFormSchema.parse(valid)).toEqual({ ...valid, passengers: 12 })
  })

  it('0 for passengers, revenue and operating cost', () => {
    expect(tripFormSchema.parse({ ...valid, passengers: '0', revenue: '0', operatingCost: '0.00' })).toMatchObject({
      passengers: 0,
      revenue: '0',
      operatingCost: '0.00',
    })
  })

  it('100 passengers and the largest amount the database holds', () => {
    expect(tripFormSchema.parse({ ...valid, passengers: '100', revenue: '99999999.99' })).toMatchObject({
      passengers: 100,
      revenue: '99999999.99',
    })
  })

  it('a driver name with spaces around it, trimmed', () => {
    expect(tripFormSchema.parse({ ...valid, driverName: '  Mara Quinn  ' }).driverName).toBe('Mara Quinn')
  })
})

describe('tripFormSchema refuses', () => {
  it('an empty form, naming every required field', () => {
    expect(errorsFor(emptyTripForm)).toEqual({
      tripDate: 'Choose the trip date.',
      routeId: 'Choose a route.',
      driverName: DRIVER,
      passengers: PASSENGERS,
      revenue: MONEY,
      operatingCost: MONEY,
    })
  })

  it('a date that is not a real calendar date', () => {
    expect(errorsFor({ tripDate: '2026-02-30' })).toEqual({ tripDate: 'Choose the trip date.' })
  })

  it('a driver name of only spaces, or over 100 characters', () => {
    expect(errorsFor({ driverName: '   ' })).toEqual({ driverName: DRIVER })
    expect(errorsFor({ driverName: 'x'.repeat(101) })).toEqual({ driverName: DRIVER })
    expect(errorsFor({ driverName: 'x'.repeat(100) })).toEqual({})
  })

  it.each(['-1', '1.5', '101', 'ten', '1e2'])('%s passengers', (passengers) => {
    expect(errorsFor({ passengers })).toEqual({ passengers: PASSENGERS })
  })

  it.each(['-0.01', '10.255', 'abc', '1,000', '100000000'])('%s as revenue or operating cost', (amount) => {
    expect(errorsFor({ revenue: amount, operatingCost: amount })).toEqual({ revenue: MONEY, operatingCost: MONEY })
  })

  it('a status outside the three', () => {
    expect(errorsFor({ status: 'Delayed' as TripFormInput['status'] })).toEqual({
      status: 'Choose Scheduled, Completed or Cancelled.',
    })
  })
})
