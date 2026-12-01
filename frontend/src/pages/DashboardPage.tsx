import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../api/client'
import { areaLabel } from '../api/areaLabel'
import type { Dashboard, ForecastPoint, ForecastSeries, RiskAssessment } from '../api/types'
import { AreaPicker } from '../components/AreaPicker'
import { AtlasArrow, SafetyLinks } from '../components/AtlasUtility'
import { Banner } from '../components/Banner'
import { StatusBadge } from '../components/StatusBadge'
import { useSelectedArea } from '../hooks/useSelectedArea'

const ZONE = 'Asia/Karachi'
const STALE_MS = 30 * 60 * 1000
const calendar = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
const dayKey = (time: string | Date) => calendar.format(new Date(time))

type Day = { date: string; value: number | null; probability?: number | null }
type Result<T> = { state: 'loading' } | { state: 'error' } | { state: 'ready'; data: T }

function isStale(series: ForecastSeries) {
  return series.status === 'CACHED' && Date.now() - Date.parse(series.fetchedAt) >= STALE_MS
}

function dailyRain(points: ForecastPoint[]): Day[] {
  const byDay = new Map<string, Map<number, ForecastPoint>>()
  for (const point of points) {
    const date = dayKey(point.time)
    const hours = byDay.get(date) ?? new Map<number, ForecastPoint>()
    hours.set(Math.floor(Date.parse(point.time) / 3_600_000), point)
    byDay.set(date, hours)
  }
  return [...byDay].sort(([a], [b]) => a.localeCompare(b)).map(([date, hours]) => {
    const observed = [...hours.values()]
    const rain = observed.map((point) => point.value).filter((value) => value !== null)
    const chances = observed.map((point) => point.probability).filter((value) => value !== null)
    return {
      date,
      value: rain.length === 24 ? Math.round(rain.reduce((sum, value) => sum + value, 0) * 100) / 100 : null,
      probability: chances.length ? Math.max(...chances) : null,
    }
  })
}

function SeriesMeta({ series, locale }: { series: ForecastSeries; locale: string }) {
  const { t } = useTranslation()
  const updated = new Intl.DateTimeFormat(locale, { timeZone: ZONE, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(series.fetchedAt))
  return (
    <div className="atlas-series-source">
      <StatusBadge status={series.status} />
      <span>{t('common.source')}: <bdi>{series.source}</bdi></span>
      <span>{t('common.unit')}: <bdi>{series.unit}</bdi></span>
      <span>{t('common.updated')}: <time dateTime={series.fetchedAt}>{updated}</time> · <bdi>PKT</bdi></span>
    </div>
  )
}

function ForecastChart({ title, days, series, locale, rain = false }: {
  title: string; days: Day[]; series: ForecastSeries; locale: string; rain?: boolean
}) {
  const { t } = useTranslation()
  const label = t(rain ? 'dashboard.rain' : 'dashboard.discharge')
  const chance = t('atlas.maxProbability')
  const fmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  const shortDate = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const fullDate = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
  const date = (value: string) => new Date(value + 'T00:00:00Z')
  const valueText = (value: number | null | undefined, unit: string) =>
    value == null ? t('risk.unavailable') : <bdi dir="ltr">{fmt.format(value)} {unit}</bdi>
  const hasValues = series.status !== 'UNAVAILABLE' && days.some((d) => d.value !== null || d.probability != null)

  return (
    <section className="atlas-chart">
      <p className="atlas-chart-kicker">{t(rain ? 'atlas.weather' : 'atlas.hydrology')}</p>
      <h2>{title}</h2>
      {hasValues ? (
        <>
          <div className="atlas-chart-key">
            <span><i aria-hidden="true" className="atlas-key-swatch" />{label} (<bdi>{series.unit}</bdi>)</span>
            {rain && <span><i aria-hidden="true" className="atlas-key-swatch atlas-key-swatch-probability" />{chance} (%)</span>}
          </div>
          <div className="atlas-plot">
            <ResponsiveContainer width="100%" height={224} minWidth={0}>
              <ComposedChart data={days} margin={{ left: 1, right: 7, top: 8, bottom: 4 }} accessibilityLayer={false}>
                <CartesianGrid vertical={false} stroke="var(--atlas-rule)" />
                <XAxis dataKey="date" tickFormatter={(value) => shortDate.format(date(value))} tickLine={false} tick={{ fontSize: 10, fill: 'var(--atlas-muted)' }} minTickGap={10} padding={rain ? undefined : { right: 14 }} />
                <YAxis yAxisId="value" width={43} tickLine={false} tick={{ fontSize: 10, fill: 'var(--atlas-muted)' }} />
                {rain && <YAxis yAxisId="probability" orientation="right" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} width={40} tickFormatter={(value) => value + '%'} tickLine={false} tick={{ fontSize: 10, fill: 'var(--atlas-muted)' }} />}
                <Tooltip labelFormatter={(value) => fullDate.format(date(String(value)))} contentStyle={{ background: 'var(--atlas-white)', borderColor: 'var(--atlas-rule)', color: 'var(--atlas-ink)' }} itemStyle={{ color: 'var(--atlas-ink)' }} />
                {rain
                  ? <Bar yAxisId="value" dataKey="value" name={label + ' (' + series.unit + ')'} fill="var(--atlas-blue)" maxBarSize={32} isAnimationActive={false} />
                  : <Line yAxisId="value" dataKey="value" name={label + ' (' + series.unit + ')'} stroke="var(--atlas-blue)" strokeWidth={2.5} dot={{ r: 3 }} connectNulls={false} isAnimationActive={false} />}
                {rain && <Line yAxisId="probability" dataKey="probability" name={chance + ' (%)'} stroke="var(--atlas-sediment)" strokeWidth={2} strokeDasharray="5 3" dot={{ r: 2 }} connectNulls={false} isAnimationActive={false} />}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </>
      ) : <p className="atlas-note">{t(rain ? 'atlas.noRain' : 'dashboard.noRiver')}</p>}
      <SeriesMeta series={series} locale={locale} />
      {rain && hasValues && <p className="atlas-note">{t('atlas.rainCoverage')}</p>}
      {days.length > 0 && series.status !== 'UNAVAILABLE' && (
        <details className="atlas-values">
          <summary>{t('atlas.viewValues')}</summary>
          <table aria-label={title}>
            <thead><tr><th scope="col">{t('atlas.date')}</th><th scope="col">{label}</th>{rain && <th scope="col">{chance}</th>}</tr></thead>
            <tbody>{days.map((day) => (
              <tr key={day.date}>
                <th scope="row">{fullDate.format(date(day.date))}</th>
                <td>{valueText(day.value, series.unit)}</td>
                {rain && <td>{valueText(day.probability, '%')}</td>}
              </tr>
            ))}</tbody>
          </table>
        </details>
      )}
    </section>
  )
}

function ForecastSkeleton() {
  const { t } = useTranslation()
  return (
    <div className="atlas-grid atlas-charts" role="status">
      <span className="sr-only">{t('common.loading')}</span>
      {['rainOutlook', 'riverOutlook'].map((key) => (
        <section className="atlas-chart atlas-chart-placeholder" key={key}>
          <h2>{t('atlas.' + key)}</h2>
          <span className="atlas-skeleton" aria-hidden="true" />
        </section>
      ))}
    </div>
  )
}

function Reading({ label, value, unit, locale }: { label: string; value: number | null | undefined; unit?: string; locale: string }) {
  const { t } = useTranslation()
  return (
    <div className="atlas-reading">
      <dt>{label}</dt>
      <dd className={value === null ? 'atlas-reading-missing' : undefined}>
        {value === undefined ? <span className="atlas-skeleton" aria-hidden="true" />
          : value === null ? t('risk.unavailable')
          : <bdi dir="ltr">{new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value)} <small>{unit}</small></bdi>}
      </dd>
    </div>
  )
}

function Outlook({ areaId }: { areaId: string }) {
  const { t, i18n } = useTranslation()
  const [forecast, setForecast] = useState<Result<Dashboard>>({ state: 'loading' })
  const [risk, setRisk] = useState<Result<RiskAssessment>>({ state: 'loading' })
  useEffect(() => {
    let current = true
    void api.dashboard(areaId)
      .then((data) => { if (current) setForecast({ state: 'ready', data }) })
      .catch(() => { if (current) setForecast({ state: 'error' }) })
    void api.risk(areaId)
      .then((data) => { if (current) setRisk({ state: 'ready', data }) })
      .catch(() => { if (current) setRisk({ state: 'error' }) })
    return () => { current = false }
  }, [areaId])

  const locale = i18n.language === 'ur' ? 'ur-PK' : 'en-PK'
  const today = dayKey(new Date())
  const data = forecast.state === 'ready' ? forecast.data : null
  const assessment = risk.state === 'ready' ? risk.data : null
  const currentRisk = assessment?.date === today ? assessment : null
  const end = new Date(today + 'T00:00:00Z')
  end.setUTCDate(end.getUTCDate() + 6)
  const lastDay = end.toISOString().slice(0, 10)
  const withinWeek = ({ date }: Day) => date >= today && date <= lastDay
  const rain = dailyRain(data?.rain.points ?? []).filter(withinWeek)
  const river = (data?.discharge.points ?? []).map((point) => ({ date: dayKey(point.time), value: point.value })).filter(withinWeek)
  const sample = data && [data.rain, data.discharge].some((series) => series.status === 'SAMPLE')
  const stale = data && [data.rain, data.discharge].some(isStale)

  return (
    <>
      {sample && <Banner tone="warn">{t('dashboard.sampleWarning')}</Banner>}
      {stale && <Banner tone="info">{t('atlas.stale')}</Banner>}
      <section className="atlas-grid atlas-summary" aria-label={t('atlas.today')}>
        <div className="atlas-risk-today">
          <p className="atlas-eyebrow">{t('atlas.today')} · <bdi>PKT</bdi></p>
          <div className="atlas-risk-status">
            <h2>{t('atlas.riskTitle')}</h2>
            {risk.state !== 'loading' && (
              <strong className="atlas-risk-mark" data-level={currentRisk?.level}>{t('risk.level.' + (currentRisk?.level ?? 'unknown'))}</strong>
            )}
            {currentRisk && <StatusBadge status={currentRisk.dataStatus} />}
          </div>
          {currentRisk
            ? <p lang="en" dir="ltr" className="text-start">{currentRisk.reason}</p>
            : <p role="status">{t(risk.state === 'loading' ? 'common.loading' : 'atlas.riskUnavailable')}</p>}
          <div className="atlas-risk-actions">
            <Link to={'/risk?' + new URLSearchParams({ area: areaId }).toString()}>{t('atlas.riskDetails')} <AtlasArrow /></Link>
            <Link to={'/alerts?' + new URLSearchParams({ area: areaId }).toString()}>{t('alerts.follow')}</Link>
          </div>
        </div>
        <dl className="atlas-readings">
          <Reading label={t('atlas.todayRain')} value={forecast.state === 'loading' ? undefined : rain.find((day) => day.date === today)?.value ?? null} unit={data?.rain.unit} locale={locale} />
          <Reading label={t('atlas.todayRiver')} value={forecast.state === 'loading' ? undefined : river.find((day) => day.date === today)?.value ?? null} unit={data?.discharge.unit} locale={locale} />
        </dl>
      </section>
      {forecast.state === 'loading' && <ForecastSkeleton />}
      {forecast.state === 'error' && <Banner tone="error">{t('atlas.forecastUnavailable')}</Banner>}
      {data && (
        <div className="atlas-grid atlas-charts">
          <ForecastChart title={t('atlas.rainOutlook')} days={rain} series={data.rain} locale={locale} rain />
          <ForecastChart title={t('atlas.riverOutlook')} days={river} series={data.discharge} locale={locale} />
        </div>
      )}
    </>
  )
}

export function DashboardPage() {
  const { t } = useTranslation()
  const { areas, areaId, setAreaId, error, loading } = useSelectedArea()
  const [search, setSearch] = useSearchParams()
  const area = areas.find((item) => item.id === search.get('area')) ?? areas.find((item) => item.id === areaId)

  function select(id: string) {
    setAreaId(id)
    setSearch((previous) => {
      const next = new URLSearchParams(previous)
      next.set('area', id)
      return next
    }, { replace: true })
  }

  return (
    <div className="atlas-enter atlas-dashboard">
      <div className="atlas-dashboard-heading">
        <div>
          <p className="atlas-eyebrow">{t('atlas.forecastLabel')}</p>
          <h1 className="atlas-dashboard-title">{area ? areaLabel(area, t) : t('dashboard.title')}</h1>
          {area && <p>{t('atlas.rivers.' + area.riverName, { defaultValue: area.riverName })}</p>}
        </div>
        <div className="atlas-risk-actions">
          <AreaPicker areas={areas} areaId={area?.id ?? null} onChange={select} />
          <Link to="/request-help" className="atlas-auth-text-link">{t('nav.request-help')} <AtlasArrow /></Link>
        </div>
      </div>
      {area ? <Outlook key={area.id} areaId={area.id} />
        : loading ? <ForecastSkeleton />
        : <Banner tone="warn">{t(error ? 'risk.areasFailed' : 'risk.noAreas')}</Banner>}
      <p className="atlas-dashboard-disclaimer">{t('common.disclaimer')}</p>
      <SafetyLinks />
    </div>
  )
}
