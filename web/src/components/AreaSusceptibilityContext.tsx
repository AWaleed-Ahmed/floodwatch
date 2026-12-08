import { useTranslation } from 'react-i18next'
import type { Area } from '../api/types'

export function AreaSusceptibilityContext({ area }: { area: Area }) {
  const { t } = useTranslation()
  const share = area.highSusceptibilitySharePct
  if (share == null) return null

  return (
    <p className="fw-susceptibility">
      <strong>{t('location.highSusceptibilityShare')}: {share.toFixed(1)}%</strong>
      <br />
      <span>{t('location.highSusceptibilityNote')}</span>
    </p>
  )
}
