import { describe, expect, it } from 'vitest'
import { formatUsdTick, routeNameLines } from '@/lib/chart'

describe('routeNameLines', () => {
  it('puts a route name on two lines at " - ", so it fits under its columns on a phone', () => {
    expect(routeNameLines('Route B - University Express')).toEqual(['Route B', 'University Express'])
  })

  it('keeps a name without " - " on one line', () => {
    expect(routeNameLines('Night Loop')).toEqual(['Night Loop'])
  })

  it('splits only at the first " - "', () => {
    expect(routeNameLines('Route E - North - South')).toEqual(['Route E', 'North - South'])
  })

  it('also wraps by whole words when a route gets little room (about 9 to 10 characters on a phone)', () => {
    expect(routeNameLines('Route B - University Express', 10)).toEqual(['Route B', 'University', 'Express'])
    expect(routeNameLines('Route A - Harbor Line', 9)).toEqual(['Route A', 'Harbor', 'Line'])
    expect(routeNameLines('Route C - Airport Shuttle', 30)).toEqual(['Route C', 'Airport Shuttle'])
  })

  it('gives no blank lines for doubled or trailing spaces in a name', () => {
    expect(routeNameLines('Route D - Night  Bus ', 5)).toEqual(['Route', 'D', 'Night', 'Bus'])
  })

  it('never breaks a word, even one longer than the room', () => {
    expect(routeNameLines('Night Loop', 4)).toEqual(['Night', 'Loop'])
  })
})

describe('formatUsdTick', () => {
  it('shows axis values as whole dollars in full', () => {
    expect(formatUsdTick(0)).toBe('$0')
    expect(formatUsdTick(1000)).toBe('$1,000')
    expect(formatUsdTick(5000)).toBe('$5,000')
  })
})
