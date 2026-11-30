import { useTranslation } from 'react-i18next'
import type { Area } from '../api/types'
import { areaLabel } from '../api/areaLabel'

interface Props {
  areas: Area[]
  areaId: string | null
  onChange: (id: string) => void
}

export function SelectChevron() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false">
      <path d="m5.5 7.75 4.5 4.5 4.5-4.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function AreaPicker({ areas, areaId, onChange }: Props) {
  const { t } = useTranslation()
  return (
    <label className="atlas-area-control">
      <span>{t('common.area')}</span>
      <span className="atlas-select">
        <select
          value={areaId ?? ''}
          onChange={(e) => onChange(e.target.value)}
          disabled={!areas.length}
        >
          {!areas.length && <option value="">—</option>}
          {areas.map((a) => (
            <option key={a.id} value={a.id}>
              {areaLabel(a, t)}
            </option>
          ))}
        </select>
        <SelectChevron />
      </span>
    </label>
  )
}
