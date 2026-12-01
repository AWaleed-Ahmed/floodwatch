import { useTranslation } from 'react-i18next'
import { areaLabel } from '../api/areaLabel'
import type { Area } from '../api/types'
import { locate, useUserLocation } from '../lib/location'

/**
 * Says which sector the page shows and why: the user's own (found by location) or one they picked. Lets them
 * check their location again or go back to their own sector. Texts live under location.<context>.
 */
export function LocationLine({ area, homeArea, here, context, onBack }: {
  area?: Area; homeArea?: Area; here: boolean; context: 'shelters' | 'outlook'; onBack: () => void
}) {
  const { t } = useTranslation()
  const location = useUserLocation()
  if (location.status === 'idle' || location.status === 'locating') return <p className="atlas-location-line" role="status">{t('location.finding')}</p>
  if (location.status !== 'ready') {
    return (
      <p className="atlas-location-line" role="status">
        {t('location.' + context + '.failed.' + location.status, { sector: area ? areaLabel(area, t) : '' })}{' '}
        <button type="button" className="atlas-alert-link-button" onClick={locate}>{t('location.tryAgain')}</button>
      </p>
    )
  }
  if (here && homeArea) return <p className="atlas-location-line">{t('location.' + context + '.near', { sector: areaLabel(homeArea, t) })}</p>
  return (
    <p className="atlas-location-line">
      {t('location.' + context + '.browsing', { sector: area ? areaLabel(area, t) : '' })}{' '}
      {homeArea && <button type="button" className="atlas-alert-link-button" onClick={onBack}>{t('location.backTo', { sector: areaLabel(homeArea, t) })}</button>}
    </p>
  )
}

