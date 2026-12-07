import { useTranslation } from 'react-i18next'
import type { Area } from '../api/types'

export function AreaSusceptibilityContext({ area }: { area: Area }) {
  const { t } = useTranslation()
  const share = area.highSusceptibilitySharePct
  if (share == null) return null

  return (
    <p className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-slate-700">
      <strong>{t('location.highSusceptibilityShare')}: {share.toFixed(1)}%</strong>
      <br />
      <span>{t('location.highSusceptibilityNote')}</span>
    </p>
  )
}
