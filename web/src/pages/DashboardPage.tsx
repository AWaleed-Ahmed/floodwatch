import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../api/client'
import { areaLabel } from '../api/areaLabel'
import type { Area, Dashboard, DataStatus, RiskAssessment, Shelter } from '../api/types'
import { AreaPicker } from '../components/AreaPicker'
import { AtlasArrow } from '../components/AtlasUtility'
import { Banner } from '../components/Banner'
import { DirectionsMenu } from '../components/Directions'
import { LocationLine } from '../components/LocationLine'
import { TechnicalDetails } from '../components/TechnicalDetails'
import { useSelectedArea } from '../hooks/useSelectedArea'
import { distanceKm } from '../lib/distance'
import { nearest, useUserLocation, type Point } from '../lib/location'
import { summariseWeek, worstStatus } from '../lib/riskSummary'

const ZONE = 'Asia/Karachi'
const calendar = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
const dayKey = (time: string | Date) => calendar.format(new Date(time))
const OPEN_METEO = { name: 'Open-Meteo', url: 'https://open-meteo.com/', licence: 'CC BY 4.0' }

type Result<T> = { state: 'loading' } | { state: 'error' } | { state: 'ready'; data: T }

function useResult<T>(load: () => Promise<T>, key: string): [Result<T>, () => void] {
  const [result, setResult] = useState<{ key: string; value: Result<T> }>({ key, value: { state: 'loading' } })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let current = true
    load()
      .then((data) => current && setResult({ key, value: { state: 'ready', data } }))
      .catch(() => current && setResult({ key, value: { state: 'error' } }))
    return () => {
      current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt])
  return [result.key === key ? result.value : { state: 'loading' }, () => setAttempt((value) => value + 1)]
}

function useDateFormats() {
  const { i18n } = useTranslation()
  const locale = i18n.language === 'ur' ? 'ur-PK' : 'en-PK'
  const date = (value: string) => new Date(value + 'T00:00:00Z')
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' })
  const short = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', timeZone: 'UTC' })
  const time = new Intl.DateTimeFormat(locale, { timeZone: ZONE, hour: 'numeric', minute: '2-digit' })
  return {
    locale,
    weekday: (value: string) => weekday.format(date(value)),
    short: (value: string) => short.format(date(value)),
    time: (value: string) => time.format(new Date(value)),
  }
}

/** The answer people come for: today's level, one sentence on what it means, and one on what to do. */
function RiskAnswer({ days, area }: { days: RiskAssessment[]; area: Area }) {
  const { t } = useTranslation()
  const formats = useDateFormats()
  const summary = summariseWeek(days, dayKey(new Date()))
  const day = summary.peakDay ? formats.weekday(summary.peakDay.date) : ''
  const params = { day, sector: areaLabel(area, t) }
  const tone = summary.peakDay?.level === 'HIGH' || summary.today === 'HIGH' ? 'HIGH'
    : summary.peakDay?.level === 'MEDIUM' || summary.today === 'MEDIUM' ? 'MEDIUM'
    : summary.today ?? 'unknown'

  return (
    <section className="atlas-home-answer" data-tone={tone} aria-labelledby="home-answer-title">
      <p className="atlas-eyebrow">{t('home.todayIn', params)}</p>
      <div className="atlas-home-answer-row">
        <strong className="atlas-home-level" data-level={summary.today ?? 'unknown'}>{t('risk.level.' + (summary.today ?? 'unknown'))}</strong>
        <div>
          <h2 id="home-answer-title">{t('home.summary.' + summary.key + '.title', params)}</h2>
          <p>{t('home.summary.' + summary.key + '.action', params)}</p>
        </div>
      </div>
    </section>
  )
}

/** Seven coloured chips, one per day, each linking to that day on the Risk page. */
function WeekStrip({ days, areaId }: { days: RiskAssessment[]; areaId: string }) {
  const { t } = useTranslation()
  const formats = useDateFormats()
  const today = dayKey(new Date())
  return (
    <section aria-labelledby="home-week-title" className="atlas-home-week">
      <div className="atlas-home-section-head">
        <h2 id="home-week-title">{t('home.week')}</h2>
        <Link to={'/risk?' + new URLSearchParams({ area: areaId })} className="atlas-auth-text-link">{t('home.why')} <AtlasArrow /></Link>
      </div>
      <ol>
        {days.map((day) => (
          <li key={day.date}>
            <Link to={'/risk?' + new URLSearchParams({ area: areaId, date: day.date })} data-level={day.level ?? 'unknown'} aria-current={day.date === today ? 'date' : undefined}>
              <span className="atlas-home-week-day">{day.date === today ? t('home.today') : formats.short(day.date)}</span>
              <span className="atlas-home-week-level">{t('risk.level.' + (day.level ?? 'unknown'))}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Actions({ areaId }: { areaId: string }) {
  const { t } = useTranslation()
  const links = [
    { to: '/shelters', key: 'shelter', icon: 'M4 10 12 4l8 6v9H4Z M9 19v-5h6v5' },
    { to: '/safety', key: 'safety', icon: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6Z M9 12l2 2 4-4' },
    { to: '/request-help', key: 'help', icon: 'M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10Z' },
    { to: '/alerts?' + new URLSearchParams({ area: areaId }), key: 'alerts', icon: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4Z M10 20h4' },
  ]
  return (
    <nav className="atlas-home-actions" aria-label={t('home.actionsLabel')}>
      {links.map((link) => (
        <Link key={link.key} to={link.to}>
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d={link.icon} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" /></svg>
          <span><strong>{t('home.actions.' + link.key + '.title')}</strong><small>{t('home.actions.' + link.key + '.note')}</small></span>
        </Link>
      ))}
    </nav>
  )
}

/** The closest shelter, preferring one that staff marked open. */
function NearestShelter({ origin, fromYou }: { origin: Point; fromYou: Point | null }) {
  const { t, i18n } = useTranslation()
  const key = origin.lat.toFixed(4) + ',' + origin.lon.toFixed(4)
  const [result] = useResult(() => api.shelters(undefined, origin), key)
  if (result.state !== 'ready' || !result.data.length) return null
  const shelter: Shelter = result.data.find((item) => item.status === 'OPEN') ?? result.data[0]
  const km = distanceKm(origin, { lat: shelter.latitude, lon: shelter.longitude })
  const number = new Intl.NumberFormat(i18n.language === 'ur' ? 'ur-PK' : 'en-PK', { maximumFractionDigits: 1 })
  return (
    <section className="atlas-home-shelter" aria-labelledby="home-shelter-title" data-status={shelter.status}>
      <h2 id="home-shelter-title">{t(shelter.status === 'OPEN' ? 'home.nearestOpen' : 'home.nearestShelter')}</h2>
      <h3 dir="auto">{shelter.name}</h3>
      <p className="atlas-shelter-status">
        <span className="fw-status-dot" aria-hidden="true" />
        <strong>{t('shelterStatus.' + shelter.status)}</strong>
        <span className="atlas-shelter-when">{t(fromYou ? 'shelters.kmFromYou' : 'shelters.kmFromCentre', { km: number.format(Math.max(0.1, Math.round(km * 10) / 10)) })}</span>
      </p>
      <div className="atlas-shelter-actions">
        <DirectionsMenu shelter={shelter} from={fromYou} />
        <Link to="/shelters" className="atlas-alert-link-button">{t('home.allShelters')}</Link>
      </div>
    </section>
  )
}

/** Rain per day as plain bars, with the wettest day said in words. */
function RainChart({ days }: { days: RiskAssessment[] }) {
  const { t } = useTranslation()
  const formats = useDateFormats()
  const number = new Intl.NumberFormat(formats.locale, { maximumFractionDigits: 1 })
  const rows = days.map((day) => ({ date: day.date, mm: day.rainMm }))
  const known = rows.filter((row): row is { date: string; mm: number } => row.mm !== null)
  const wettest = known.reduce<{ date: string; mm: number } | null>((best, row) => (!best || row.mm > best.mm ? row : best), null)
  const summary = !known.length ? t('home.rain.unknown')
    : !wettest || wettest.mm < 0.5 ? t('home.rain.dry')
    : t('home.rain.wettest', { day: formats.weekday(wettest.date), mm: number.format(wettest.mm) })

  return (
    <section className="atlas-home-rain" aria-labelledby="home-rain-title">
      <h2 id="home-rain-title">{t('home.rain.title')}</h2>
      <p>{summary}</p>
      {known.length > 0 && (
        <div className="atlas-plot" aria-hidden="true">
          <ResponsiveContainer width="100%" height={190} minWidth={0}>
            <BarChart data={rows} margin={{ left: 0, right: 4, top: 20, bottom: 0 }} accessibilityLayer={false}>
              <CartesianGrid vertical={false} stroke="var(--atlas-rule)" />
              <XAxis dataKey="date" tickFormatter={formats.short} tickLine={false} tick={{ fontSize: 11, fill: 'var(--atlas-muted)' }} />
              <YAxis width={30} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: 'var(--atlas-muted)' }} allowDecimals={false} />
              <Tooltip formatter={(value) => [number.format(Number(value)) + ' mm', t('home.rain.label')]} labelFormatter={(value) => formats.weekday(String(value))}
                contentStyle={{ background: 'var(--atlas-white)', borderColor: 'var(--atlas-rule)', color: 'var(--atlas-ink)' }} />
              <Bar dataKey="mm" fill="var(--atlas-blue)" maxBarSize={34} radius={[3, 3, 0, 0]} isAnimationActive={false}>
                <LabelList dataKey="mm" position="top" formatter={(value) => (Number(value) >= 0.5 ? number.format(Number(value)) : '')} style={{ fontSize: 11, fill: 'var(--atlas-ink)' }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <ul className="sr-only">
        {rows.map((row) => <li key={row.date}>{formats.weekday(row.date)}: {row.mm === null ? t('risk.unavailable') : number.format(row.mm) + ' mm'}</li>)}
      </ul>
      <p className="atlas-home-rain-unit">{t('home.rain.unit')}</p>
    </section>
  )
}

/** One short line on how fresh the data is; sample data gets a warning instead. */
function Freshness({ status, fetchedAt }: { status: DataStatus | null; fetchedAt: string | null }) {
  const { t } = useTranslation()
  const formats = useDateFormats()
  if (status === 'SAMPLE' || status === 'UNAVAILABLE') return <Banner tone="warn">{t('home.fresh.sample')}</Banner>
  if (!fetchedAt) return null
  return <p className="atlas-home-fresh">{t(status === 'CACHED' ? 'home.fresh.cached' : 'home.fresh.live', { time: formats.time(fetchedAt) })}</p>
}

function Outlook({ area, origin, fromYou }: { area: Area; origin: Point; fromYou: Point | null }) {
  const { t } = useTranslation()
  const [week, retryWeek] = useResult(() => api.riskWeek(area.id), area.id)
  const [forecast] = useResult<Dashboard>(() => api.dashboard(area.id), area.id)

  if (week.state === 'loading') return <div className="atlas-home-loading" role="status"><span className="atlas-skeleton atlas-skeleton-title" aria-hidden="true" />{t('common.loading')}</div>
  if (week.state === 'error') {
    return (
      <Banner tone="error">
        {t('risk.loadFailed')}{' '}
        <button type="button" className="atlas-alert-link-button" onClick={retryWeek}>{t('risk.retry')}</button>
      </Banner>
    )
  }

  const days = week.data
  const today = dayKey(new Date())
  const now = days.find((day) => day.date === today)
  const data = forecast.state === 'ready' ? forecast.data : null
  const status = worstStatus([...days.map((day) => day.dataStatus), ...(data ? [data.rain.status, data.discharge.status] : [])])
  const chances = (data?.rain.points ?? []).filter((point) => dayKey(point.time) === today).map((point) => point.probability).filter((value) => value !== null)
  const peakChance = chances.length ? Math.max(...chances) : null
  const fmt = (value: number | null | undefined, digits = 2) => (value == null ? t('risk.unavailable') : value.toFixed(digits))

  return (
    <>
      <RiskAnswer days={days} area={area} />
      <Freshness status={status} fetchedAt={data?.rain.fetchedAt ?? null} />
      <WeekStrip days={days} areaId={area.id} />
      <Actions areaId={area.id} />
      <div className="atlas-home-grid">
        <RainChart days={days} />
        <NearestShelter origin={origin} fromYou={fromYou} />
      </div>
      <TechnicalDetails
        values={[
          { label: t('tech.riskToday'), value: now?.level ?? t('risk.level.unknown') },
          { label: t('tech.rainToday'), value: fmt(now?.rainMm, 1), unit: 'mm' },
          { label: t('tech.peakChance'), value: peakChance === null ? t('risk.unavailable') : String(peakChance), unit: '%' },
          { label: t('tech.riverFlow'), value: fmt(now?.discharge), unit: 'm³/s' },
          { label: t('tech.typicalFlow'), value: fmt(now?.baseline), unit: 'm³/s' },
          { label: t('tech.flowRatio'), value: fmt(now?.ratio), unit: '×' },
          { label: t('tech.stream'), value: t('atlas.rivers.' + area.riverName, { defaultValue: area.riverName }) },
          { label: t('tech.sectorCentre'), value: `${area.latitude.toFixed(4)}, ${area.longitude.toFixed(4)}` },
          ...(now?.reason ? [{ label: t('tech.modelReason'), value: now.reason }] : []),
        ]}
        sources={[
          { ...OPEN_METEO, name: data?.rain.source ?? 'Open-Meteo Forecast API' },
          { ...OPEN_METEO, name: data?.discharge.source ?? 'Open-Meteo Flood API (GloFAS)' },
        ]}
        updated={data?.rain.fetchedAt ?? null}
        status={status ?? undefined}
        method={t('tech.riskMethod')}
      />
    </>
  )
}

export function DashboardPage() {
  const { t } = useTranslation()
  const { areas, areaId, setAreaId, error, loading } = useSelectedArea()
  const location = useUserLocation()
  const [search, setSearch] = useSearchParams()
  const area = areas.find((item) => item.id === search.get('area')) ?? areas.find((item) => item.id === areaId)
  const located = location.status === 'ready' ? location.point : null
  const homeArea = located ? nearest(located, areas) : undefined
  const fromYou = located && area && homeArea?.id === area.id ? located : null

  function select(id: string) {
    setAreaId(id)
    setSearch((previous) => {
      const next = new URLSearchParams(previous)
      next.delete('area')
      return next
    }, { replace: true })
  }

  return (
    <div className="atlas-enter atlas-dashboard atlas-home">
      <div className="atlas-dashboard-heading">
        <div>
          <p className="atlas-eyebrow">{t('home.eyebrow')}</p>
          <h1 className="atlas-dashboard-title">{area ? areaLabel(area, t) : t('dashboard.title')}</h1>
          <LocationLine area={area} homeArea={homeArea} here={Boolean(fromYou)} context="outlook" onBack={() => homeArea && select(homeArea.id)} />
        </div>
        <AreaPicker areas={areas} areaId={area?.id ?? null} onChange={select} />
      </div>
      {area ? <Outlook key={area.id} area={area} origin={fromYou ?? { lat: area.latitude, lon: area.longitude }} fromYou={fromYou} />
        : loading ? <div className="atlas-home-loading" role="status">{t('common.loading')}</div>
        : <Banner tone="warn">{t(error ? 'risk.areasFailed' : 'risk.noAreas')}</Banner>}
      <p className="atlas-dashboard-disclaimer">{t('common.disclaimer')}</p>
    </div>
  )
}
