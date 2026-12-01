import { describe, expect, it } from 'vitest'
import { insidePakistan, nearest, parseDemoLocation } from './location'

describe('demo location setting', () => {
  it('reads "lat,lon" with or without spaces', () => {
    expect(parseDemoLocation('33.6522,73.0131')).toEqual({ lat: 33.6522, lon: 73.0131 })
    expect(parseDemoLocation(' 33.65 , 73.01 ')).toEqual({ lat: 33.65, lon: 73.01 })
  })

  it('ignores empty, malformed and outside-Pakistan values', () => {
    expect(parseDemoLocation(undefined)).toBeNull()
    expect(parseDemoLocation('')).toBeNull()
    expect(parseDemoLocation('H-11')).toBeNull()
    expect(parseDemoLocation('51.5,-0.12')).toBeNull()
  })
})

describe('nearest sector', () => {
  const sectors = [
    { id: 'g-11', latitude: 33.6680, longitude: 72.9960 },
    { id: 'h-11', latitude: 33.6544, longitude: 73.0092 },
    { id: 'i-8', latitude: 33.6660, longitude: 73.0730 },
  ]

  it('picks the sector whose centre is closest', () => {
    expect(nearest({ lat: 33.6522, lon: 73.0131 }, sectors)?.id).toBe('h-11')
    expect(nearest({ lat: 33.67, lon: 73.07 }, sectors)?.id).toBe('i-8')
  })

  it('returns nothing for an empty list', () => {
    expect(nearest({ lat: 33.6, lon: 73 }, [])).toBeUndefined()
  })

  it('uses the same Pakistan box as the backend', () => {
    expect(insidePakistan({ lat: 33.65, lon: 73.01 })).toBe(true)
    expect(insidePakistan({ lat: 40, lon: 73 })).toBe(false)
  })
})
