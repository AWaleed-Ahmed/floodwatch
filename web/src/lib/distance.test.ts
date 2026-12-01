import { describe, expect, it } from 'vitest'
import { distanceKm } from './distance'

describe('distanceKm', () => {
  it('is about 111.2 km per degree of latitude', () => {
    expect(distanceKm({ lat: 33, lon: 73 }, { lat: 34, lon: 73 })).toBeCloseTo(111.19, 1)
  })

  it('is zero for the same point', () => {
    expect(distanceKm({ lat: 33.6687, lon: 72.9987 }, { lat: 33.6687, lon: 72.9987 })).toBe(0)
  })
})
