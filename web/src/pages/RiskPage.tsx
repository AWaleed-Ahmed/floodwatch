import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { areaHasVerifiedRiverFlow, areaLabel } from '../api/areaLabel'
import { api } from '../api/client'
import type { RiskAssessment } from '../api/types'
import { AreaPicker } from '../components/AreaPicker'
import { AreaSusceptibilityContext } from '../components/AreaSusceptibilityContext'
import { Banner } from '../components/Banner'
import { StatusBadge } from '../components/StatusBadge'
import { AtlasArrow, SafetyLinks } from '../components/AtlasUtility'
import { useSelectedArea } from '../hooks/useSelectedArea'

type Forecast = { days: RiskAssessment[] } | { failed: true }

function RiskIcon({ name, className }: { name: 'shield' | 'rain' | 'flow' | 'baseline' | 'ratio' | 'info'; className?: string }) {
  const common = {
    viewBox: '0 0 24 24',
    width: 24,
    height: 24,
    'aria-hidden': true as const,
    focusable: false as const,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
  }

  if (name === 'shield') return <svg {...common}><path d="M12 3 19 6v5.5c0 4.3-2.8 7.7-7 9.5-4.2-1.8-7-5.2-7-9.5V6l7-3Z" /><path d="M7.5 10.5c1.3-1.4 2.7-1.4 4 0s2.7 1.4 4 0M7.5 14c1.3-1.4 2.7-1.4 4 0s2.7 1.4 4 0" /></svg>
  if (name === 'rain') return <svg {...common}><path d="M7 15.5a4.5 4.5 0 1 1 .8-8.9A5.5 5.5 0 0 1 18 9a3.3 3.3 0 0 1-.5 6.5H7Z" /><path d="m9 18-1 2m5-2-1 2m5-2-1 2" /></svg>
  if (name === 'flow' || name === 'baseline') return <svg {...common}><path d="M3 9c2.2-2.2 4.3-2.2 6.5 0s4.3 2.2 6.5 0 4.3-2.2 6.5 0M3 14c2.2-2.2 4.3-2.2 6.5 0s4.3 2.2 6.5 0 4.3-2.2 6.5 0M5 19h14" /></svg>
  if (name === 'ratio') return <svg {...common}><path d="M3 7h18M12 7v13M6 7l-4 8h8L6 7Zm12 0-4 8h8l-4-8ZM8 20h8" /></svg>
  return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" /></svg>
}

function RiskForecast({ areaId, riverFlowVerified, selectedDate, onSelectDate }: {
  areaId: string; riverFlowVerified: boolean; selectedDate: string | null; onSelectDate: (date: string) => void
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
    { key: 'rain', icon: 'rain' as const, value: selected.rainMm, unit: 'mm' },
    ...(riverFlowVerified
      ? [
          { key: 'discharge', icon: 'flow' as const, value: selected.discharge, unit: 'm³/s' },
          { key: 'baseline', icon: 'baseline' as const, value: selected.baseline, unit: 'm³/s' },
          { key: 'ratio', icon: 'ratio' as const, value: selected.ratio, unit: '×' },
        ]
      : []),
  ]

  return (
    <>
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
          <p className="atlas-eyebrow"><RiskIcon name="shield" /><span><time dateTime={selected.date}>{formatDate(selected.date)}</time> · <bdi>PKT</bdi></span></p>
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
          {metrics.map(({ key, icon, value, unit }) => (
            <div className="atlas-reading" key={key}>
              <dt><RiskIcon name={icon} /><span>{t(`risk.${key}`)}</span></dt>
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
  const riverFlowVerified = area ? areaHasVerifiedRiverFlow(area) : false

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
      <section className="atlas-risk-hero" aria-labelledby="risk-title">
        <div className="atlas-risk-hero-copy">
          <span className="atlas-risk-hero-icon"><RiskIcon name="shield" /></span>
          <div>
            <h1 id="risk-title">{t('risk.title')}</h1>
            {area && (
              <p>
                {areaLabel(area, t)} · {t('tech.stream')}: {riverFlowVerified
                  ? <>
                      <bdi>{t('atlas.rivers.' + area.riverName, { defaultValue: area.riverName })}</bdi>
                      {area.experimental && <small className="atlas-river-credit"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer noopener">© OpenStreetMap contributors</a></small>}
                    </>
                  : t('location.riverFlowUnverified')}
              </p>
            )}
          </div>
        </div>
        <AreaPicker areas={areas} areaId={areaId} onChange={select} />
      </section>
      {loading && <p role="status" className="atlas-risk-loading">{t('common.loading')}</p>}
      {error && <Banner tone="error">{t('risk.areasFailed')}</Banner>}
      {!loading && !error && areas.length === 0 && <p className="mt-6 text-ink-600">{t('risk.noAreas')}</p>}
      {area && (
        <>
          <AreaSusceptibilityContext area={area} />
          <RiskForecast key={area.id} areaId={area.id} riverFlowVerified={riverFlowVerified} selectedDate={search.get('date')} onSelectDate={(date) => {
            setSearch({ area: area.id, date }, { replace: true })
          }} />
        </>
      )}
      <aside className="atlas-risk-guidance">
        <p><RiskIcon name="info" />{t('common.disclaimer')}</p>
        <div className="atlas-risk-actions">
          <a href="https://ffd.pmd.gov.pk/" target="_blank" rel="noreferrer" className="atlas-auth-text-link">{t('risk.bulletins')} <AtlasArrow diagonal /></a>
          {area && <Link to={'/alerts?' + new URLSearchParams({ area: area.id })} className="atlas-auth-text-link">{t('alerts.follow')} <AtlasArrow /></Link>}
        </div>
      </aside>
      <SafetyLinks />
    </div>
  )
}
