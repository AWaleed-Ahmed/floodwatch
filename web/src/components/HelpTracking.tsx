import { useTranslation } from 'react-i18next'
import type { HelpRequestSummary } from '../api/types'
import { DashIcon } from './DashIcon'

/** Staff-recorded practice request status. Assignment does not imply dispatch; "on the way" and "arrived" appear only after the team reports them. */
export function HelpTracking({ request, onRefresh }: { request: HelpRequestSummary; onRefresh: () => void }) {
  const { t, i18n } = useTranslation()
  const updated = new Intl.DateTimeFormat(i18n.language === 'ur' ? 'ur-PK' : 'en-PK', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi',
  })
  const step = request.status === 'ASSIGNED' && request.progress ? request.progress : null
  const need = t('helpRequest.need.' + request.need)
  const people = t('helpRequest.peopleCount', { count: request.people })

  return (
    <section className="fw-help-track" data-status={request.status} aria-labelledby="help-status">
      <div className="fw-help-track-top">
        <h2 id="help-status">{t('helpRequest.tracking')}</h2>
        <button type="button" className="atlas-alert-link-button" onClick={onRefresh}>{t('helpRequest.refresh')}</button>
      </div>

      <div className="fw-help-state" aria-live="polite">
        <span className="fw-help-state-icon" aria-hidden="true">
          <DashIcon name={request.status === 'RESOLVED' ? 'check' : 'lifebuoy'} size={22} />
        </span>
        <div>
          <p className="fw-help-state-label">{t(step ? 'helpRequest.progress.' + step : 'helpRequest.status.' + request.status)}</p>
          <p className="fw-help-state-note">{t(step ? 'helpRequest.progressNote.' + step : 'helpRequest.statusNote.' + request.status)}</p>
        </div>
      </div>

      <dl className="fw-help-facts">
        <div><dt>{t('helpRequest.needLabel')}</dt><dd>{need} · {people}</dd></div>
        <div><dt>{t('helpRequest.reference')}</dt><dd><bdi>{request.id}</bdi></dd></div>
        <div><dt>{t('common.updated')}</dt><dd><time dateTime={request.updatedAt}>{updated.format(new Date(request.updatedAt))} · <bdi>PKT</bdi></time></dd></div>
      </dl>
    </section>
  )
}
