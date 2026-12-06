import type { TFunction } from 'i18next'
import type { Area } from './types'

const SECTOR = /^([D-I])-(\d+)$/
/** Islamabad sector names such as G-11 keep their number and get the series letter in the page language (جی-11 in Urdu). */
export function areaLabel(area: Area, t: TFunction) {
  const sector = SECTOR.exec(area.name)
  return sector ? t('atlas.sectorLetter.' + sector[1], { defaultValue: sector[1] }) + '-' + sector[2] : area.name
}

export function areaPlaceLabel(area: Area, t: TFunction) {
  const label = areaLabel(area, t)
  const city = area.city ?? t('atlas.defaultCity')
  return area.name === city ? label : t('home.place', { sector: label, city })
}

export function areaHasVerifiedRiverFlow(area: Area) {
  return area.riverFlowVerified ?? !area.experimental
}

export function groupAreas(areas: Area[], defaultCity: string) {
  const groups = new Map<string, Area[]>()
  for (const area of areas) {
    const city = area.city ?? defaultCity
    const group = groups.get(city) ?? []
    group.push(area)
    groups.set(city, group)
  }
  return Array.from(groups, ([city, groupedAreas]) => ({ city, areas: groupedAreas }))
}
