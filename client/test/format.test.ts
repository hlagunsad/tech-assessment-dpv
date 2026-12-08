import { describe, expect, it } from 'vitest'
import { formatUsd, tripCount } from '@/lib/format'

describe('formatUsd', () => {
  it('shows an amount as US dollars with two decimals and thousands separators', () => {
    expect(formatUsd('1140.75')).toBe('$1,140.75')
    expect(formatUsd('702.25')).toBe('$702.25')
  })

  it('always shows two decimals', () => {
    expect(formatUsd('0')).toBe('$0.00')
    expect(formatUsd('0.00')).toBe('$0.00')
    expect(formatUsd('85.5')).toBe('$85.50')
  })

  it('shows the largest amount the database holds exactly', () => {
    expect(formatUsd('99999999.99')).toBe('$99,999,999.99')
  })
})

describe('tripCount', () => {
  it('counts trips in words', () => {
    expect(tripCount(0)).toBe('0 trips')
    expect(tripCount(1)).toBe('1 trip')
    expect(tripCount(15)).toBe('15 trips')
  })
})
