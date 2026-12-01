import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { areaLabel } from '../api/areaLabel'
import { api } from '../api/client'
import type { RiskAssessment } from '../api/types'
import { AreaPicker } from '../components/AreaPicker'
import { Banner } from '../components/Banner'
import { StatusBadge } from '../components/StatusBadge'
import { AtlasArrow, SafetyLinks } from '../components/AtlasUtility'
import { useSelectedArea } from '../hooks/useSelectedArea'

type Forecast = { days: RiskAssessment[] } | { failed: true }

function RiskForecast({ areaId, selectedDate, onSelectDate }: {
  areaId: string; selectedDate: string | null; onSelectDate: (date: string) => void
}) {
  const { t, i18n } = useTranslation()
  const [forecast, setForecast] = useState<Forecast | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    api.riskWeek(areaId)
      .then((days) => { if (current) setForecast({ days }) })
      .catch(() => { if (current) setForecast({ failed: true }) })
    return () => { current = false }
  }, [areaId, attempt])

  if (!forecast) return (
    <div role="status" className="atlas-risk-loading">
      <span className="atlas-skeleton atlas-skeleton-title" aria-hidden="true" />
      {t('common.loading')}
    </div>
  )
  if ('failed' in forecast) {
    return (
      <Banner tone="error">
        {t('risk.loadFailed')}{' '}
        <button type="button" className="atlas-alert-link-button" onClick={() => {
          setForecast(null)
          setAttempt((value) => value + 1)
        }}>{t('risk.retry')}</button>
      </Banner>
    )
  }

  const selected = forecast.days.find((day) => day.date === selectedDate) ?? forecast.days[0]
  if (!selected) return <p className="mt-6 text-ink-600">{t('risk.noForecast')}</p>

  const locale = i18n.language === 'ur' ? 'ur-PK' : 'en-PK'
  // The API returns a Pakistan calendar date. Format it without shifting the day.
  const dateFormat = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
  const numberFormat = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  const formatDate = (date: string) => dateFormat.format(new Date(date + 'T00:00:00Z'))
  const level = selected.level ?? 'unknown'
  const metrics = [
    { key: 'rain', value: selected.rainMm, unit: 'mm' },
    { key: 'discharge', value: selected.discharge, unit: 'm³/s' },
    { key: 'baseline', value: selected.baseline, unit: 'm³/s' },
    { key: 'ratio', value: selected.ratio, unit: '×' },
  ]

  return (
    <>
      <h2 className="atlas-risk-week-title">{t('risk.week')}</h2>
      <ul aria-label={t('risk.week')} className="atlas-risk-week">
        {forecast.days.map((day) => (
          <li key={day.date}>
            <button
              type="button"
              aria-pressed={selected.date === day.date}
              onClick={() => onSelectDate(day.date)}
              aria-controls="risk-detail"
            >
              <time dateTime={day.date}>{formatDate(day.date)}</time>
              <span className="atlas-risk-mark" data-level={day.level ?? undefined}>{t(`risk.level.${day.level ?? 'unknown'}`)}</span>
            </button>
          </li>
        ))}
      </ul>
      <section id="risk-detail" aria-labelledby="risk-day" className="atlas-risk-detail">
        <div className="atlas-risk-explanation" aria-live="polite">
          <p className="atlas-eyebrow"><time dateTime={selected.date}>{formatDate(selected.date)}</time> · <bdi>PKT</bdi></p>
          <h2 id="risk-day">{t('risk.assessment')}</h2>
          <div className="atlas-risk-status">
            <strong className="atlas-risk-mark" data-level={selected.level ?? undefined}>{t(`risk.level.${level}`)}</strong>
            <StatusBadge status={selected.dataStatus} />
          </div>
          {level === 'unknown'
            ? <p className="atlas-risk-explanation-note">{t(selected.discharge == null ? 'risk.missingFlow' : 'risk.missingComparison')}</p>
            : <p dir="ltr" lang="en" className="atlas-risk-explanation-note">{selected.reason}</p>}
          {selected.dataStatus === 'CACHED' && <p className="atlas-risk-explanation-note">{t('risk.cachedHelp')}</p>}
          {selected.dataStatus === 'SAMPLE' && <p className="atlas-risk-explanation-note">{t('risk.sampleHelp')}</p>}
        </div>
        <dl className="atlas-risk-metrics">
          {metrics.map(({ key, value, unit }) => (
            <div className="atlas-reading" key={key}>
              <dt>{t(`risk.${key}`)}</dt>
              <dd className={value === null ? 'atlas-reading-missing' : undefined}>
                {value === null ? t('risk.unavailable') : <bdi dir="ltr">{numberFormat.format(value)} <small>{unit}</small></bdi>}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  )
}

export function RiskPage() {
  const { t } = useTranslation()
  const { areas, areaId: savedArea, setAreaId, error, loading } = useSelectedArea()
  const [search, setSearch] = useSearchParams()
  const requestedArea = search.get('area')
  const areaId = areas.some((area) => area.id === requestedArea) ? requestedArea : savedArea
  const area = areas.find((item) => item.id === areaId)

  function select(id: string) {
    setAreaId(id)
    setSearch((previous) => {
      const next = new URLSearchParams(previous)
      next.set('area', id)
      return next
    }, { replace: true })
  }

  return (
    <div className="atlas-risk-page">
      <header className="atlas-dashboard-heading">
        <div>
          <h1 className="atlas-dashboard-title">{t('risk.title')}</h1>
          {area && <p>{areaLabel(area, t)} · <bdi>{t('atlas.rivers.' + area.riverName, { defaultValue: area.riverName })}</bdi></p>}
        </div>
        <AreaPicker areas={areas} areaId={areaId} onChange={select} />
      </header>
      {loading && <p role="status" className="atlas-risk-loading">{t('common.loading')}</p>}
      {error && <Banner tone="error">{t('risk.areasFailed')}</Banner>}
      {!loading && !error && areas.length === 0 && <p className="mt-6 text-ink-600">{t('risk.noAreas')}</p>}
      {area && (
        <RiskForecast key={area.id} areaId={area.id} selectedDate={search.get('date')} onSelectDate={(date) => {
          setSearch({ area: area.id, date }, { replace: true })
        }} />
      )}
      <aside className="atlas-risk-guidance">
        <p>{t('common.disclaimer')}</p>
        <div className="atlas-risk-actions">
          <a href="https://ffd.pmd.gov.pk/" target="_blank" rel="noreferrer" className="atlas-auth-text-link">{t('risk.bulletins')} <AtlasArrow diagonal /></a>
          {area && <Link to={'/alerts?' + new URLSearchParams({ area: area.id })} className="atlas-auth-text-link">{t('alerts.follow')} <AtlasArrow /></Link>}
        </div>
      </aside>
      <SafetyLinks />
    </div>
  )
}
