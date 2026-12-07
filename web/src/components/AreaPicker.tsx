import { useTranslation } from 'react-i18next'
import type { Area } from '../api/types'
import { areaLabel, groupAreas } from '../api/areaLabel'

interface Props {
  areas: Area[]
  areaId: string | null
  onChange: (id: string) => void
  placeholder?: string
}

interface CityAreaPickerProps extends Props {
  className?: string
}

export function SelectChevron() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false">
      <path d="m5.5 7.75 4.5 4.5 4.5-4.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function AreaPicker({ areas, areaId, onChange, placeholder }: Props) {
  const { t } = useTranslation()
  const groups = groupAreas(areas, t('atlas.defaultCity'))
  return (
    <label className="atlas-area-control">
      <span>{t('common.area')}</span>
      <span className="atlas-select">
        <select
          value={areaId ?? ''}
          onChange={(event) => onChange(event.target.value)}
          disabled={!areas.length}
        >
          {!areas.length && <option value="">{placeholder ?? '—'}</option>}
          {areas.length > 0 && placeholder && !areaId && <option value="">{placeholder}</option>}
          {groups.map((group) => (
            <optgroup key={group.city} label={group.city}>
              {group.areas.map((area) => (
                <option key={area.id} value={area.id}>{areaLabel(area, t)}</option>
              ))}
            </optgroup>
          ))}
        </select>
        <SelectChevron />
      </span>
    </label>
  )
}

export function CityAreaPicker({ areas, areaId, onChange, placeholder, className }: CityAreaPickerProps) {
  const { t } = useTranslation()
  const defaultCity = t('atlas.defaultCity')
  const groups = groupAreas(areas, defaultCity)
  const selectedArea = areas.find((area) => area.id === areaId)
  const selectedCity = selectedArea ? selectedArea.city ?? defaultCity : groups[0]?.city ?? ''
  const selectedGroup = groups.find((group) => group.city === selectedCity)

  return (
    <div className={['atlas-city-area-picker', className].filter(Boolean).join(' ')}>
      <label className="atlas-area-control">
        <span>{t('common.city')}</span>
        <span className="atlas-select">
          <select
            aria-label={t('common.city')}
            value={selectedCity}
            onChange={(event) => {
              const nextArea = groups.find((group) => group.city === event.target.value)?.areas[0]
              if (nextArea) onChange(nextArea.id)
            }}
            disabled={!groups.length}
          >
            {!groups.length && <option value="">{placeholder ?? '—'}</option>}
            {groups.map((group) => <option key={group.city} value={group.city}>{group.city}</option>)}
          </select>
          <SelectChevron />
        </span>
      </label>
      <label className="atlas-area-control">
        <span>{t('common.area')}</span>
        <span className="atlas-select">
          <select
            aria-label={t('common.area')}
            value={areaId ?? ''}
            onChange={(event) => onChange(event.target.value)}
            disabled={!selectedGroup?.areas.length}
          >
            {!selectedGroup?.areas.length && <option value="">{placeholder ?? '—'}</option>}
            {Boolean(selectedGroup?.areas.length) && placeholder && !areaId && <option value="">{placeholder}</option>}
            {selectedGroup?.areas.map((area) => (
              <option key={area.id} value={area.id}>{areaLabel(area, t)}</option>
            ))}
          </select>
          <SelectChevron />
        </span>
      </label>
    </div>
  )
}
