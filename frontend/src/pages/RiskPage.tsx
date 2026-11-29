import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { api } from '../api/client'
import type { RiskAssessment, RiskLevel } from '../api/types'
import { AreaPicker } from '../components/AreaPicker'
import { Banner } from '../components/Banner'
import { StatusBadge } from '../components/StatusBadge'
import { useSelectedArea } from '../hooks/useSelectedArea'

const levelStyles: Record<RiskLevel | 'unknown', string> = {
  LOW: 'bg-teal-50 text-teal-800',
  MEDIUM: 'bg-amber-50 text-amber-900',
  HIGH: 'bg-red-50 text-red-900',
  unknown: 'bg-ink-50 text-ink-800',
}

type Forecast = { days: RiskAssessment[] } | { failed: true }

function RiskForecast({ areaId }: { areaId: string }) {
  const { t, i18n } = useTranslation()
  const [forecast, setForecast] = useState<Forecast | null>(null)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    api.riskWeek(areaId)
      .then((days) => { if (current) setForecast({ days }) })
      .catch(() => { if (current) setForecast({ failed: true }) })
    return () => { current = false }
  }, [areaId, attempt])

  if (!forecast) return <p role="status" className="mt-6 text-ink-600">{t('common.loading')}</p>
  if ('failed' in forecast) {
    return (
      <Banner tone="error">
        {t('risk.loadFailed')}{' '}
        <button type="button" className="min-h-11 font-semibold underline" onClick={() => {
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
      <ul aria-label={t('risk.week')} className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {forecast.days.map((day) => (
          <li key={day.date}>
            <button
              type="button"
              aria-pressed={selected.date === day.date}
              onClick={() => setSelectedDate(day.date)}
              className="flex h-full min-h-14 w-full flex-col items-start gap-1 rounded-xl border border-ink-200 px-3 py-2 text-start text-sm aria-pressed:border-teal-700 aria-pressed:bg-teal-50 focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              <span className="font-semibold">{formatDate(day.date)}</span>
              <span>{t(`risk.level.${day.level ?? 'unknown'}`)}</span>
            </button>
          </li>
        ))}
      </ul>
      <section aria-labelledby="risk-day" className="mt-4 rounded-3xl border border-ink-100 p-5 sm:p-6">
        <h2 id="risk-day" className="font-display text-2xl">{formatDate(selected.date)}</h2>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${levelStyles[level]}`}>{t(`risk.level.${level}`)}</span>
          <StatusBadge status={selected.dataStatus} />
        </div>
        <p dir="ltr" lang="en" className="mt-4 text-ink-800">{selected.reason}</p>
        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-ink-100 pt-4 sm:grid-cols-4">
          {metrics.map(({ key, value, unit }) => (
            <div key={key}>
              <dt className="text-sm text-ink-600">{t(`risk.${key}`)}</dt>
              <dd className="mt-1 font-semibold tabular-nums">
                {value === null ? t('risk.unavailable') : <bdi dir="ltr">{numberFormat.format(value)} {unit}</bdi>}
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

  function select(id: string) {
    setAreaId(id)
    setSearch({ area: id }, { replace: true })
  }

  return (
    <>
      <h1 className="font-display text-[clamp(2.25rem,5vw,3.5rem)] leading-tight tracking-[-0.02em] ur:leading-[1.8] ur:tracking-normal">{t('risk.title')}</h1>
      {loading && <p role="status" className="mt-6 text-ink-600">{t('common.loading')}</p>}
      {error && <Banner tone="error">{t('risk.areasFailed')}</Banner>}
      {!loading && !error && areas.length === 0 && <p className="mt-6 text-ink-600">{t('risk.noAreas')}</p>}
      {!loading && areaId && areas.some((area) => area.id === areaId) && (
        <>
          <div className="mt-6"><AreaPicker areas={areas} areaId={areaId} onChange={select} /></div>
          <RiskForecast key={areaId} areaId={areaId} />
        </>
      )}
      <aside className="mt-6 border-t border-ink-100 pt-4 text-sm text-ink-800">
        <p>{t('common.disclaimer')}</p>
        <a href="https://ffd.pmd.gov.pk/" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-semibold text-teal-800 underline focus-visible:ring-2 focus-visible:ring-teal-600">
          {t('risk.bulletins')}
        </a>
      </aside>
    </>
  )
}
