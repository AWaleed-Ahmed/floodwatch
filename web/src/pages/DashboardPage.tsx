import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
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
  const long = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
  const time = new Intl.DateTimeFormat(locale, { timeZone: ZONE, hour: 'numeric', minute: '2-digit' })
  return {
    locale,
    weekday: (value: string) => weekday.format(date(value)),
    short: (value: string) => short.format(date(value)),
    long: (value: string) => long.format(date(value)),
    time: (value: string) => time.format(new Date(value)),
  }
}

/** How full each day's gauge is drawn, by level. Unknown days stay empty with a dashed outline. */
const GAUGE: Record<string, number> = { LOW: 0.24, MEDIUM: 0.56, HIGH: 0.9, unknown: 0 }

/**
 * The answer people come for, set as one sentence: the risk words carry their level's colour, so the
 * sentence itself is the indicator. The action sentence and freshness line sit underneath.
 */
function RiskAnswer({ days, area, freshness }: { days: RiskAssessment[]; area: Area; freshness: ReactNode }) {
  const { t } = useTranslation()
  const formats = useDateFormats()
  const today = dayKey(new Date())
  const summary = summariseWeek(days, today)
  const params = { day: summary.peakDay ? formats.weekday(summary.peakDay.date) : '', sector: areaLabel(area, t) }
  const peak = summary.peakDay?.level ?? summary.today ?? 'unknown'

  return (
    <section className="atlas-home-answer" aria-labelledby="home-answer-title">
      <p className="atlas-home-kicker">
        <span>{t('home.todayIn', params)}</span>
        <time dateTime={today}>{formats.long(today)}</time>
      </p>
      <h2 id="home-answer-title" className="atlas-home-statement">
        <Trans
          i18nKey={'home.summary.' + summary.key + '.title'}
          values={params}
          components={{
            now: <span className="atlas-home-word" data-level={summary.today ?? 'unknown'} />,
            peak: <span className="atlas-home-word" data-level={summary.peakDay?.level ?? 'unknown'} />,
          }}
        />
      </h2>
      <p className="atlas-home-action">{t('home.summary.' + summary.key + '.action', params)}</p>
      {freshness}
      <Waterline level={peak} />
    </section>
  )
}

/** A slow wave under the answer, drawn at the week's worst level. Still when the user prefers less motion. */
function Waterline({ level }: { level: string }) {
  const wave = 'M0 14 C 40 4, 80 24, 120 14 S 200 4, 240 14 S 320 24, 360 14 S 440 4, 480 14'
  return (
    <svg className="atlas-home-waterline" data-level={level} viewBox="0 0 240 28" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d={wave} />
      <path d={wave} />
    </svg>
  )
}

/**
 * The week as a row of staff gauges, like the depth boards on a nullah wall: water rises with the risk
 * level, and the day's rain sits under each gauge. Each day opens its detail on the Risk page.
 */
function WeekGauge({ days, areaId }: { days: RiskAssessment[]; areaId: string }) {
  const { t } = useTranslation()
  const formats = useDateFormats()
  const today = dayKey(new Date())
  const number = new Intl.NumberFormat(formats.locale, { maximumFractionDigits: 1 })
  const known = days.filter((day) => day.rainMm !== null)
  const wettest = known.reduce<RiskAssessment | null>((best, day) => (!best || day.rainMm! > best.rainMm! ? day : best), null)
  const rainLine = !known.length ? t('home.rain.unknown')
    : !wettest || wettest.rainMm! < 0.5 ? t('home.rain.dry')
    : t('home.rain.wettest', { day: formats.weekday(wettest.date), mm: number.format(wettest.rainMm!) })

  return (
    <section className="atlas-home-week" aria-labelledby="home-week-title">
      <header className="atlas-home-section-head">
        <h2 id="home-week-title">{t('home.week')}</h2>
        <Link to={'/risk?' + new URLSearchParams({ area: areaId })} className="atlas-home-quiet-link">{t('home.why')} <AtlasArrow /></Link>
      </header>
      <ol className="atlas-home-gauges">
        {days.map((day, index) => {
          const level = day.level ?? 'unknown'
          return (
            <li key={day.date}>
              <Link to={'/risk?' + new URLSearchParams({ area: areaId, date: day.date })} data-level={level}
                aria-current={day.date === today ? 'date' : undefined}
                aria-label={`${formats.weekday(day.date)}: ${t('risk.level.' + level)}, ${day.rainMm === null ? t('risk.unavailable') : number.format(day.rainMm) + ' mm'}`}>
                <span className="atlas-home-gauge-day">{day.date === today ? t('home.today') : formats.short(day.date)}</span>
                <span className="atlas-home-gauge" style={{ '--fill': GAUGE[level], '--delay': index * 70 + 'ms' } as CSSProperties}>
                  <span className="atlas-home-gauge-water" />
                </span>
                <span className="atlas-home-gauge-level">{t('risk.level.' + level)}</span>
                <span className="atlas-home-gauge-rain">{day.rainMm === null ? '–' : number.format(day.rainMm)}<small> mm</small></span>
              </Link>
            </li>
          )
        })}
      </ol>
      <p className="atlas-home-caption">{rainLine} {t('home.rain.unit')}</p>
    </section>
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
      <h2 id="home-shelter-title" className="atlas-home-label">{t(shelter.status === 'OPEN' ? 'home.nearestOpen' : 'home.nearestShelter')}</h2>
      <p className="atlas-home-shelter-name" dir="auto">{shelter.name}</p>
      <p className="atlas-shelter-status">
        <span className="fw-status-dot" aria-hidden="true" />
        <strong>{t('shelterStatus.' + shelter.status)}</strong>
        <span className="atlas-shelter-when">{t(fromYou ? 'shelters.kmFromYou' : 'shelters.kmFromCentre', { km: number.format(Math.max(0.1, Math.round(km * 10) / 10)) })}</span>
      </p>
      <div className="atlas-shelter-actions">
        <DirectionsMenu shelter={shelter} from={fromYou} />
        <Link to="/shelters" className="atlas-home-quiet-link">{t('home.allShelters')} <AtlasArrow /></Link>
      </div>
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
    <nav className="atlas-home-actions" aria-labelledby="home-actions-title">
      <h2 id="home-actions-title" className="atlas-home-label">{t('home.actionsLabel')}</h2>
      <ul>
        {links.map((link) => (
          <li key={link.key}>
            <Link to={link.to}>
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d={link.icon} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" /></svg>
              <span><strong>{t('home.actions.' + link.key + '.title')}</strong><small>{t('home.actions.' + link.key + '.note')}</small></span>
              <AtlasArrow />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** One short line on how fresh the data is; sample data gets a warning instead. */
function Freshness({ status, fetchedAt }: { status: DataStatus | null; fetchedAt: string | null }) {
  const { t } = useTranslation()
  const formats = useDateFormats()
  if (status === 'SAMPLE' || status === 'UNAVAILABLE') return <p className="atlas-home-fresh" data-warn="true">{t('home.fresh.sample')}</p>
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
      <RiskAnswer days={days} area={area} freshness={<Freshness status={status} fetchedAt={data?.rain.fetchedAt ?? null} />} />
      <WeekGauge days={days} areaId={area.id} />
      <div className="atlas-home-ledger">
        <NearestShelter origin={origin} fromYou={fromYou} />
        <Actions areaId={area.id} />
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
