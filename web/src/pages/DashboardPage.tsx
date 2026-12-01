import { useEffect, useState } from 'react'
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

/** The stream compared with its usual monsoon flow, in words people use. */
function streamWord(ratio: number | null | undefined) {
  if (ratio == null) return 'unknown'
  if (ratio < 0.8) return 'below'
  if (ratio <= 1.3) return 'normal'
  if (ratio <= 2) return 'above'
  return 'farAbove'
}

/**
 * Current conditions, laid out the way weather and flood-warning services do: the status badge and one
 * line of advice on the left, three readings people understand on the right.
 */
function Conditions({ days, area, selected, date, chance, fetchedAt, status, onToday }: {
  days: RiskAssessment[]; area: Area; selected: RiskAssessment | undefined; date: string; chance: number | null
  fetchedAt: string | null; status: DataStatus | null; onToday: () => void
}) {
  const { t } = useTranslation()
  const formats = useDateFormats()
  const today = dayKey(new Date())
  const isToday = date === today
  const summary = summariseWeek(days, today)
  const params = { day: isToday ? (summary.peakDay ? formats.weekday(summary.peakDay.date) : '') : formats.weekday(date), sector: areaLabel(area, t) }
  const level = (isToday ? summary.today : selected?.level) ?? 'unknown'
  /** Today keeps the look-ahead sentence; another day gets that day's own sentence. */
  const textKey = isToday ? 'home.summary.' + summary.key : 'home.day.' + level
  const now = selected
  const peakChance = chance
  const number = new Intl.NumberFormat(formats.locale, { maximumFractionDigits: 1 })
  const stream = streamWord(now?.ratio)
  const asOf = fetchedAt ? t(status === 'CACHED' ? 'home.asOfSaved' : 'home.asOf', { time: formats.time(fetchedAt) }) : null

  return (
    <section className="atlas-home-now" id="home-now" aria-labelledby="home-now-title" aria-live="polite">
      <div className="atlas-home-now-main">
        <p className="atlas-home-now-meta">
          <span>{isToday ? t('home.today') + ' · ' : ''}{formats.long(date)}</span>
          {asOf && <span>{asOf}</span>}
        </p>
        <span className="atlas-home-badge" data-level={level}>
          <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M10 2.5S4.5 8.6 4.5 12.2a5.5 5.5 0 0 0 11 0C15.5 8.6 10 2.5 10 2.5Z" fill="currentColor" /></svg>
          {t('risk.level.' + level)}
        </span>
        <h2 id="home-now-title">
          <Trans
            i18nKey={textKey + '.title'}
            values={params}
            components={{
              now: <span className="atlas-home-word" data-level={level} />,
              peak: <span className="atlas-home-word" data-level={summary.peakDay?.level ?? 'unknown'} />,
            }}
          />
        </h2>
        <p className="atlas-home-now-action">{t(textKey + '.action', params)}</p>
        {!isToday && <button type="button" className="atlas-home-quiet-link" onClick={onToday}>{t('home.backToToday')}</button>}
        {(status === 'SAMPLE' || status === 'UNAVAILABLE') && <p className="atlas-home-now-warn">{t('home.fresh.sample')}</p>}
      </div>
      <dl className="atlas-home-readings">
        <div>
          <dt>{t(isToday ? 'home.reading.rain' : 'home.reading.rainDay')}</dt>
          <dd>{now?.rainMm == null ? '–' : number.format(now.rainMm)}<small> mm</small></dd>
        </div>
        <div>
          <dt>{t('home.reading.chance')}</dt>
          <dd>{peakChance == null ? '–' : number.format(peakChance)}<small>%</small></dd>
        </div>
        <div>
          <dt>{t('home.reading.stream')}</dt>
          <dd className="atlas-home-reading-word" data-stream={stream}>{t('home.stream.' + stream)}</dd>
        </div>
      </dl>
    </section>
  )
}

/** Seven coloured day cards with each day's rain. Choosing one shows that day in the conditions panel. */
function WeekStrip({ days, areaId, selected, onSelect }: { days: RiskAssessment[]; areaId: string; selected: string; onSelect: (date: string) => void }) {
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
    <section aria-labelledby="home-week-title" className="atlas-home-week">
      <div className="atlas-home-section-head">
        <h2 id="home-week-title">{t('home.week')}</h2>
        <Link to={'/risk?' + new URLSearchParams({ area: areaId, date: selected })} className="atlas-home-quiet-link">{t('home.why')} <AtlasArrow /></Link>
      </div>
      <ol>
        {days.map((day) => (
          <li key={day.date}>
            <button type="button" data-level={day.level ?? 'unknown'} aria-pressed={day.date === selected} aria-controls="home-now"
              data-today={day.date === today ? 'true' : undefined} onClick={() => onSelect(day.date)}>
              <span className="atlas-home-week-day">{day.date === today ? t('home.today') : formats.short(day.date)}</span>
              <span className="atlas-home-week-level">{t('risk.level.' + (day.level ?? 'unknown'))}</span>
              <span className="atlas-home-week-rain">{day.rainMm === null ? '–' : number.format(day.rainMm)} mm</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="atlas-home-caption">{rainLine}</p>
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

function Outlook({ area, origin, fromYou }: { area: Area; origin: Point; fromYou: Point | null }) {
  const { t } = useTranslation()
  const [week, retryWeek] = useResult(() => api.riskWeek(area.id), area.id)
  const [forecast] = useResult<Dashboard>(() => api.dashboard(area.id), area.id)
  const [picked, setPicked] = useState<string | null>(null)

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
  const date = picked && days.some((day) => day.date === picked) ? picked : today
  const now = days.find((day) => day.date === date)
  const data = forecast.state === 'ready' ? forecast.data : null
  const status = worstStatus([...days.map((day) => day.dataStatus), ...(data ? [data.rain.status, data.discharge.status] : [])])
  const chances = (data?.rain.points ?? []).filter((point) => dayKey(point.time) === date).map((point) => point.probability).filter((value) => value !== null)
  const peakChance = chances.length ? Math.max(...chances) : null
  const fmt = (value: number | null | undefined, digits = 2) => (value == null ? t('risk.unavailable') : value.toFixed(digits))

  return (
    <>
      <Conditions days={days} area={area} selected={now} date={date} chance={peakChance} fetchedAt={data?.rain.fetchedAt ?? null} status={status} onToday={() => setPicked(null)} />
      <WeekStrip days={days} areaId={area.id} selected={date} onSelect={(next) => {
        setPicked(next === today ? null : next)
        const panel = document.getElementById('home-now')
        if (panel && panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }} />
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
      <header className="atlas-home-bar">
        <div className="atlas-home-place">
          <svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true"><path d="M10 18s6-5.6 6-10A6 6 0 0 0 4 8c0 4.4 6 10 6 10Z" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="10" cy="8" r="2.2" fill="currentColor" /></svg>
          <div>
            <h1>{area ? t('home.place', { sector: areaLabel(area, t) }) : t('dashboard.title')}</h1>
            <LocationLine area={area} homeArea={homeArea} here={Boolean(fromYou)} context="outlook" onBack={() => homeArea && select(homeArea.id)} />
          </div>
        </div>
        <AreaPicker areas={areas} areaId={area?.id ?? null} onChange={select} />
      </header>
      {area ? <Outlook key={area.id} area={area} origin={fromYou ?? { lat: area.latitude, lon: area.longitude }} fromYou={fromYou} />
        : loading ? <div className="atlas-home-loading" role="status">{t('common.loading')}</div>
        : <Banner tone="warn">{t(error ? 'risk.areasFailed' : 'risk.noAreas')}</Banner>}
      <p className="atlas-dashboard-disclaimer">{t('common.disclaimer')}</p>
    </div>
  )
}
