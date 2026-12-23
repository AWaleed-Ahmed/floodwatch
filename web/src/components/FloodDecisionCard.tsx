import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import type { Area, Dashboard, ForecastSeries, RiskAssessment } from '../api/types'
import { areaHasVerifiedRiverFlow, areaPlaceLabel } from '../api/areaLabel'
import { floodDecisionDay, forecastDrill, inputFreshness } from '../lib/floodDecision'
import { AtlasArrow } from './AtlasUtility'

function Input({ name, series, usable, formatTime }: {
  name: string
  series: ForecastSeries | null
  usable: boolean
  formatTime: Intl.DateTimeFormat
}) {
  const { t } = useTranslation()
  const status = inputFreshness(series, usable, Date.now())
  const fetchedAt = series?.fetchedAt
  return (
    <div>
      <dt>{name}</dt>
      <dd>{t('floodDecision.status.' + status)}</dd>
      {(status === 'LIVE' || status === 'CACHED' || status === 'STALE') && fetchedAt && Number.isFinite(Date.parse(fetchedAt)) && (
        <dd>{t('floodDecision.fetched')}: <time dateTime={fetchedAt}>{formatTime.format(new Date(fetchedAt))} · <bdi>PKT</bdi></time></dd>
      )}
    </div>
  )
}

export function FloodDecisionCard({ area, days, data, today }: {
  area: Area
  days: RiskAssessment[]
  data: Dashboard | null
  today: string
}) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language === 'ur' ? 'ur-PK' : 'en-PK'
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' })
  const timeFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Karachi' })
  const day = floodDecisionDay(days, today)
  const rain = data?.rain ?? null
  const river = areaHasVerifiedRiverFlow(area) ? data?.discharge ?? null : null
  const hasRiverComparison = day?.discharge != null && day.baseline != null && day.baseline > 0
  const riverStatus = inputFreshness(river, hasRiverComparison, Date.now())
  const rainStatus = inputFreshness(rain, day?.rainMm != null, Date.now())
  const riverUsable = riverStatus === 'LIVE' || riverStatus === 'CACHED'
  const rainUsable = rainStatus === 'LIVE' || rainStatus === 'CACHED'
  const fullOutlook = riverUsable && rainUsable && (day?.dataStatus === 'LIVE' || day?.dataStatus === 'CACHED')
  const elevated = day?.level === 'MEDIUM' || day?.level === 'HIGH'
  const title = !fullOutlook
    ? t(riverUsable ? 'floodDecision.limited' : 'floodDecision.noRiver')
    : elevated
      ? t('floodDecision.elevated')
      : day?.level === 'LOW'
        ? t('floodDecision.noSignal')
        : t('floodDecision.noRiver')
  const date = day?.date ?? today
  const forecastPath = '/risk?' + new URLSearchParams({ area: area.id, date })
  return (
    <section className="fw-card fw-decision" aria-labelledby="flood-decision-title">
      <div className="fw-card-head">
        <h2 id="flood-decision-title">{t('floodDecision.heading')}</h2>
        <Link to={forecastPath} className="fw-section-link">{t('atlas.riskDetails')} <AtlasArrow /></Link>
      </div>
      <p className="fw-decision-place"><bdi>{areaPlaceLabel(area, t)}</bdi> · <time dateTime={date}>{date > today && <>{t('floodDecision.upcoming')}: </>}{dateFormat.format(new Date(date + 'T00:00:00Z'))} · <bdi>PKT</bdi></time></p>
      <p className="fw-decision-title">{title}</p>
      {!fullOutlook && riverUsable && <p>{t('floodDecision.limitedReason')}</p>}
      <p className="fw-decision-place">{t('floodDecision.caution')}</p>
      <details key={forecastPath} className="fw-decision-details">
        <summary>{t('floodDecision.details')}</summary>
        <dl className="fw-decision-inputs">
          <Input name={t('floodDecision.river')} series={river} usable={day?.discharge != null} formatTime={timeFormat} />
          <Input name={t('floodDecision.rain')} series={rain} usable={day?.rainMm != null} formatTime={timeFormat} />
        </dl>
        {riverUsable && hasRiverComparison && (
          <p>{t('floodDecision.comparison', { flow: day.discharge, baseline: day.baseline })}</p>
        )}
      </details>
      <nav aria-label={t('floodDecision.next')} className="atlas-risk-actions">
        <a className="atlas-incident-secondary" href="https://ffd.pmd.gov.pk/" target="_blank" rel="noreferrer">{t('floodDecision.official')}</a>
        <Link className="atlas-incident-secondary" to="/safety">{t('atlas.safetySteps')}</Link>
      </nav>
    </section>
  )
}

export function ForecastDrillCard({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const { t, i18n } = useTranslation()
  const locale = i18n.language === 'ur' ? 'ur-PK' : 'en-PK'
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' })
    .format(new Date(forecastDrill.date + 'T00:00:00Z'))
  return (
    <details className="fw-card fw-decision fw-forecast-drill" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{t('floodDecision.drillTitle')}</summary>
      {open && <>
        <p>{t('floodDecision.drillDisclaimer')}</p>
        <p><bdi>{forecastDrill.area}</bdi> · <time dateTime={forecastDrill.date}>{date} · <bdi>PKT</bdi></time></p>
        <p>{t('floodDecision.drillSignal', { flow: forecastDrill.peakM3s, threshold: forecastDrill.practiceThresholdM3s, baseline: forecastDrill.baselineM3s })}</p>
        <ol>
          <li><Link to="/safety" className="fw-section-link">{t('atlas.safetySteps')}</Link></li>
          <li><Link to="/request-help?practice=forecast" className="fw-section-link">{t('floodDecision.drillRequest')}</Link></li>
          <li>{t('floodDecision.drillStaff')} <Link to="/incidents" className="fw-section-link">{t('nav.incidents')}</Link> · <Link to="/relief" className="fw-section-link">{t('nav.relief')}</Link></li>
        </ol>
      </>}
    </details>
  )
}
