import { describe, expect, it } from 'vitest'
import type { Area } from './types'
import i18n from '../i18n'
import { areaPlaceLabel, groupAreas } from './areaLabel'

describe('area selector groups', () => {
  it('labels areas with their own city instead of always appending Islamabad', () => {
    const areas: Area[] = [
      { id: 'i-9', name: 'I-9', latitude: 0, longitude: 0, riverName: 'Nullah Lai' },
      { id: 'pk50601', name: 'Charsadda', latitude: 0, longitude: 0, riverName: 'Unverified', city: 'Charsadda' },
      { id: 'pk50602', name: 'Daulatpura', latitude: 0, longitude: 0, riverName: 'Unverified', city: 'Charsadda' },
    ]

    expect(areaPlaceLabel(areas[0], i18n.t)).toBe('I-9, Islamabad')
    expect(areaPlaceLabel(areas[1], i18n.t)).toBe('Charsadda')
    expect(areaPlaceLabel(areas[2], i18n.t)).toBe('Daulatpura, Charsadda')
  })

  it('keeps legacy areas in the default city and groups new locations by city', () => {
    const areas: Area[] = [
      { id: 'i-9', name: 'I-9', latitude: 0, longitude: 0, riverName: 'Nullah Lai' },
      { id: 'pk50601', name: 'Charsadda', latitude: 0, longitude: 0, riverName: 'Unverified', city: 'Charsadda' },
      { id: 'pk50602', name: 'Shabqadar', latitude: 0, longitude: 0, riverName: 'Unverified', city: 'Charsadda' },
    ]

    expect(groupAreas(areas, 'Islamabad')).toEqual([
      { city: 'Islamabad', areas: [areas[0]] },
      { city: 'Charsadda', areas: [areas[1], areas[2]] },
    ])
  })
})
