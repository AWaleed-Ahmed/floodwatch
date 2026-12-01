import type { TFunction } from 'i18next'
import type { Area } from './types'

const SECTOR = /^([D-I])-(\d+)$/

/** Islamabad sector names such as G-11 keep their number and get the series letter in the page language (جی-11 in Urdu). */
export function areaLabel(area: Area, t: TFunction) {
  const sector = SECTOR.exec(area.name)
  return sector ? t('atlas.sectorLetter.' + sector[1], { defaultValue: sector[1] }) + '-' + sector[2] : area.name
}
