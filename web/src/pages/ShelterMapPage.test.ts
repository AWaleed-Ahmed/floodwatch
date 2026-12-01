import { describe, expect, it } from 'vitest'
import { directionLinks } from './ShelterMapPage'

const school = { latitude: 33.6635, longitude: 72.9939 }

describe('shelter directions', () => {
  it('routes from the user when their position is known', () => {
    const [google, apple] = directionLinks(school, { lat: 33.6522, lon: 73.0131 }, false)
    const g = new URL(google.href)
    expect(g.origin + g.pathname).toBe('https://www.google.com/maps/dir/')
    expect(g.searchParams.get('origin')).toBe('33.6522,73.0131')
    expect(g.searchParams.get('destination')).toBe('33.6635,72.9939')
    const a = new URL(apple.href)
    expect(a.searchParams.get('saddr')).toBe('33.6522,73.0131')
    expect(a.searchParams.get('daddr')).toBe('33.6635,72.9939')
  })

  it('lets the map app use the phone location when ours is unknown', () => {
    const [google, apple] = directionLinks(school, null, false)
    expect(new URL(google.href).searchParams.has('origin')).toBe(false)
    expect(new URL(apple.href).searchParams.has('saddr')).toBe(false)
  })

  it('puts Apple Maps first on Apple devices', () => {
    expect(directionLinks(school, null, true).map((link) => link.key)).toEqual(['apple', 'google'])
    expect(directionLinks(school, null, false).map((link) => link.key)).toEqual(['google', 'apple'])
  })
})
