import type { TFunction } from 'i18next'
import type { Area } from './types'

const seedNames: Record<string, string> = {
  mingora: 'Mingora (Swat)',
  charsadda: 'Charsadda',
  nowshera: 'Nowshera',
}

export function areaLabel(area: Area, t: TFunction) {
  return area.name === seedNames[area.id] ? t('atlas.areas.' + area.id, { defaultValue: area.name }) : area.name
}
