import { useEffect, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { api } from '../api/client'
import { areaHasVerifiedRiverFlow, areaLabel, areaPlaceLabel } from '../api/areaLabel'
import type { Area, Dashboard, DataStatus, RiskAssessment, RiskLevel } from '../api/types'
import { AreaSusceptibilityContext } from '../components/AreaSusceptibilityContext'
import { AtlasArrow } from '../components/AtlasUtility'
import { DashIcon, levelIcon } from '../components/DashIcon'
import { Banner } from '../components/Banner'
import { LocationLine } from '../components/LocationLine'
import { SectorMiniMap } from '../components/SectorMiniMap'
import { WeatherIcon } from '../components/WeatherIcon'
import { setHeaderWeather } from '../hooks/useHeaderWeather'
import { useSelectedArea } from '../hooks/useSelectedArea'
import { nearest, useUserLocation, type Point } from '../lib/location'
import { slowNetwork } from '../lib/network'
import { summariseWeek, worstStatus } from '../lib/riskSummary'
import { currentHourWeather, dayWeather, pktDayKey } from '../lib/weather'

const ZONE = 'Asia/Karachi'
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
  const dateTime = new Intl.DateTimeFormat(locale, {
    timeZone: ZONE,
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
  return {
    locale,
    weekday: (value: string) => weekday.format(date(value)),
    short: (value: string) => short.format(date(value)),
    long: (value: string) => long.format(date(value)),
    time: (value: string) => time.format(new Date(value)),
    dateTime: (value: string) => dateTime.format(new Date(value)),
  }
}

/** The stream compared with its usual monsoon flow, in plain language. */
function streamWord(ratio: number | null | undefined): 'below' | 'normal' | 'above' | 'farAbove' | null {
  if (ratio == null) return null
  if (ratio < 0.8) return 'below'
  if (ratio <= 1.3) return 'normal'
  if (ratio <= 2) return 'above'
  return 'farAbove'
}

function StatusCircle({ level }: { level: RiskLevel | 'unknown' }) {
  return (
    <span className="fw-status-circle" data-level={level} aria-hidden="true">
      <DashIcon name={levelIcon(level)} size={28} strokeWidth={2} />
    </span>
  )
}

function HeroBanner({ area, homeArea, fromYou, onBack, level, data }: {
  area: Area
  homeArea: Area | undefined
  fromYou: Point | null
  onBack: () => void
  level: RiskLevel | 'unknown'
  data: Dashboard | null
}) {
  const { t } = useTranslation()
  const weather = currentHourWeather(data?.rain ?? null)
  const levelLabel = t('risk.level.' + level)

  return (
    <section className="fw-dash-hero" aria-label={areaPlaceLabel(area, t)}>
      {/* Only decoration: phones get the 32 KB size, and 2G or data saver skips it (the scrim colour shows instead). */}
      {!slowNetwork() && (
        <img
          src="/images/hero-banner.jpg"
          srcSet="/images/hero-banner-720.jpg 720w, /images/hero-banner.jpg 1376w"
          sizes="(max-width: 48rem) 100vw, 1280px"
          width={1376}
          height={768}
          alt=""
          decoding="async"
          className="fw-dash-hero-img"
        />
      )}
      <div className="fw-dash-hero-scrim" aria-hidden="true" />
      <div className="fw-dash-hero-content">
        <div className="fw-dash-hero-left">
          {level !== 'unknown' && (
            <span className="fw-hero-risk-pill" data-level={level}>
              <DashIcon name={levelIcon(level)} size={16} strokeWidth={2.2} />
              <span>{t('home.riskBadge', { level: levelLabel })}</span>
            </span>
          )}
          <h1 className="fw-dash-hero-title">{areaPlaceLabel(area, t)}</h1>
          <div className="fw-dash-hero-location">
            <DashIcon name="pin" size={16} />
            <LocationLine area={area} homeArea={homeArea} here={Boolean(fromYou)} context="outlook" onBack={onBack} />
          </div>
        </div>

        {(weather.temperatureC !== null || weather.conditionKey !== 'unavailable') && (
          <div className="fw-hero-conditions">
            <span className="fw-hero-conditions-label">{t('home.currentConditions')}</span>
            <div className="fw-hero-conditions-row">
              <WeatherIcon kind={weather.icon} size={42} />
              <div className="fw-hero-conditions-val">
                {weather.temperatureC !== null && <strong>{`${Math.round(weather.temperatureC)}°C`}</strong>}
                {weather.conditionKey !== 'unavailable' && <span>{t('home.weather.' + weather.conditionKey)}</span>}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

function ConditionsCard({ days, area, selected, date, chance, fetchedAt, status, onToday }: {
  days: RiskAssessment[]
  area: Area
  selected: RiskAssessment | undefined
  date: string
  chance: number | null
  fetchedAt: string | null
  status: DataStatus | null
  onToday: () => void
}) {
  const { t } = useTranslation()
  const formats = useDateFormats()
  const today = pktDayKey(new Date())
  const isToday = date === today
  const summary = summariseWeek(days, today)
  const params = {
    day: isToday ? (summary.peakDay ? formats.weekday(summary.peakDay.date) : '') : formats.weekday(date),
    sector: areaLabel(area, t),
  }
  const level: RiskLevel | 'unknown' = (isToday ? summary.today : selected?.level) ?? 'unknown'
  const textKey = isToday ? 'home.summary.' + summary.key : 'home.day.' + level
  const number = new Intl.NumberFormat(formats.locale, { maximumFractionDigits: 1 })
  const stream = streamWord(selected?.ratio)
  const asOf = fetchedAt ? t(status === 'CACHED' ? 'home.asOfSaved' : 'home.asOf', { time: formats.time(fetchedAt) }) : null

  return (
    <section className="fw-outlook-card" id="home-now" aria-labelledby="home-now-title" aria-live="polite" data-level={level === 'unknown' ? undefined : level}>
      <div className="fw-outlook-main">

        {level !== 'unknown' && <StatusCircle level={level} />}

        <div className="fw-outlook-copy">
          <p className="fw-outlook-meta">
            <span>{isToday ? t('home.today') + ' · ' : ''}{formats.long(date)}</span>
            {asOf && <> · <span>{asOf}</span></>}
          </p>
          <h2 id="home-now-title">
            <Trans
              i18nKey={textKey + '.title'}
              values={params}
              components={{
                now: <span className="fw-outlook-word" data-level={level === 'unknown' ? undefined : level} />,
                peak: <span className="fw-outlook-word" data-level={summary.peakDay?.level ?? undefined} />,
              }}
            />
          </h2>
          <p className="fw-outlook-action">{t(textKey + '.action', params)}</p>

          <div className="fw-outlook-buttons">
            <Link to={'/alerts?' + new URLSearchParams({ area: area.id })} className="fw-alerts-pill" data-level={level === 'unknown' ? undefined : level}>
              <DashIcon name="bell" size={16} />
              <span>{t('home.getAlerts')}</span>
              <AtlasArrow />
            </Link>
            {!isToday && (
              <button type="button" className="atlas-home-quiet-link" onClick={onToday}>
                {t('home.backToToday')}
              </button>
            )}
          </div>

          {(status === 'SAMPLE' || status === 'UNAVAILABLE') && (
            <p className="fw-outlook-sample-warn">{t('home.fresh.sample')}</p>
          )}
        </div>
      </div>

      <dl className="fw-outlook-metrics">
        {selected?.rainMm != null && (
          <div>
            <dt>
              <span className="fw-icon-chip"><DashIcon name="rain" size={18} /></span>
              <span>{t(isToday ? 'home.reading.rain' : 'home.reading.rainDay')}</span>
            </dt>
            <dd>{number.format(selected.rainMm)} <small>mm</small></dd>
          </div>
        )}

        {chance != null && (
          <div>
            <dt>
              <span className="fw-icon-chip"><DashIcon name="droplet" size={18} /></span>
              <span>{t('home.reading.chance')}</span>
            </dt>
            <dd>{number.format(chance)}<small>%</small></dd>
          </div>
        )}

        {stream && (
          <div>
            <dt>
              <span className="fw-icon-chip"><DashIcon name="waves" size={18} /></span>
              <span>{t('home.reading.stream')}</span>
            </dt>
            <dd><span className="fw-stream-pill" data-stream={stream}>{t('home.stream.' + stream)}</span></dd>
          </div>
        )}
      </dl>
    </section>
  )
}

function WeekStrip({ days, rainSeries, areaId, selected, onSelect }: {
  days: RiskAssessment[]
  rainSeries: Dashboard['rain'] | null
  areaId: string
  selected: string
  onSelect: (date: string) => void
}) {
  const { t } = useTranslation()
  const formats = useDateFormats()
  const today = pktDayKey(new Date())
  const number = new Intl.NumberFormat(formats.locale, { maximumFractionDigits: 1 })

  return (
    <section aria-labelledby="home-week-title" className="fw-week-section">
      <div className="fw-section-head">
        <h2 id="home-week-title">
          <DashIcon name="calendar" size={18} />
          <span>{t('home.week')}</span>
        </h2>
        <Link to={'/risk?' + new URLSearchParams({ area: areaId, date: selected })} className="fw-section-link">
          <span>{t('home.why')}</span>
          <AtlasArrow />
        </Link>
      </div>

      <ol className="fw-week-grid">
        {days.map((day) => {
          const isToday = day.date === today
          const level = day.level
          const weather = dayWeather(rainSeries, day.date, day.rainMm, isToday)
          return (
            <li key={day.date}>
              <button
                type="button"
                className="fw-day-card"
                data-level={level ?? undefined}
                aria-pressed={day.date === selected}
                aria-controls="home-now"
                data-today={isToday ? 'true' : undefined}
                onClick={() => onSelect(day.date)}
              >

                <div className="fw-day-top">
                  <span className="fw-day-name">{isToday ? t('home.today') : formats.short(day.date)}</span>
                  <span className="fw-day-icon">
                    {level === 'MEDIUM' || level === 'HIGH'
                      ? <DashIcon name="alert" size={22} strokeWidth={2} />
                      : <WeatherIcon kind={weather.icon} size={24} />}
                  </span>
                </div>

                {level != null && <span className="fw-day-level">{t('risk.level.' + level)}</span>}
                {day.rainMm != null && <span className="fw-day-rain">{number.format(day.rainMm)} mm</span>}
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function AreaDetailsCard({ area, level, updatedAt }: {
  area: Area
  level: RiskLevel | 'unknown'
  updatedAt: string | null
}) {
  const { t } = useTranslation()
  const formats = useDateFormats()

  return (
    <section className="fw-card fw-area-card" aria-labelledby="home-area-title">
      <div className="fw-card-head">
        <h2 id="home-area-title">
          <DashIcon name="pin" size={18} />
          <span>{t('home.areaDetails')}</span>
        </h2>
        <Link to="/shelters" className="fw-section-link">
          <span>{t('home.viewOnMap')}</span>
          <AtlasArrow />
        </Link>
      </div>

      <div className="fw-area-body">
        <SectorMiniMap area={area} />

        <dl className="fw-area-meta">
          <div>
            <dt>
              <DashIcon name="pin" size={16} />
              <span>{t('home.locationLabel')}</span>
            </dt>
            <dd>{areaPlaceLabel(area, t)}</dd>
          </div>

          {level !== 'unknown' && (
            <div>
              <dt>
                <DashIcon name="droplet" size={16} />
                <span>{t('home.riskLevelLabel')}</span>
              </dt>
              <dd>
                <span className="fw-risk-pill" data-level={level}>{t('risk.level.' + level)}</span>
              </dd>
            </div>
          )}

          {updatedAt && (
            <div>
              <dt>
                <DashIcon name="clock" size={16} />
                <span>{t('home.lastUpdatedLabel')}</span>
              </dt>
              <dd>{formats.dateTime(updatedAt)}</dd>
            </div>
          )}
        </dl>
      </div>
      <AreaSusceptibilityContext area={area} />
    </section>
  )
}

function SafetyResourcesCard({ areaId }: { areaId: string }) {
  const { t } = useTranslation()

  const tiles = [
    { to: '/shelters', key: 'shelter', icon: 'home' },
    { to: '/safety', key: 'safety', icon: 'shieldCheck' },
    { to: '/request-help', key: 'help', icon: 'lifebuoy' },
    { to: '/alerts?' + new URLSearchParams({ area: areaId }), key: 'alerts', icon: 'bell' },
  ] as const

  return (
    <section className="fw-card fw-resources-card" aria-labelledby="home-actions-title">
      <div className="fw-card-head">
        <h2 id="home-actions-title">
          <DashIcon name="shield" size={18} />
          <span>{t('home.safetyResources')}</span>
        </h2>
        <Link to="/safety" className="fw-section-link">
          <span>{t('home.quickActions')}</span>
          <AtlasArrow />
        </Link>
      </div>

      <nav aria-label={t('home.actionsLabel')} className="fw-resource-grid">
        {tiles.map((tile) => (
          <Link key={tile.key} to={tile.to} className="fw-resource-tile">
            <span className="fw-icon-chip fw-icon-chip-lg"><DashIcon name={tile.icon} size={22} /></span>
            <strong>{t('home.actions.' + tile.key + '.title')}</strong>
            <small>{t('home.actions.' + tile.key + '.note')}</small>
          </Link>
        ))}
      </nav>
    </section>
  )
}

function TechnicalSummaryCard({ area, now, peakChance, data, status }: {
  area: Area
  now: RiskAssessment | undefined
  peakChance: number | null
  data: Dashboard | null
  status: DataStatus | null
}) {
  const { t, i18n } = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const fmt = (value: number | null | undefined, digits = 2) => (value == null ? t('risk.unavailable') : value.toFixed(digits))
  const locale = i18n.language === 'ur' ? 'ur-PK' : 'en-PK'
  const updated = data?.rain.fetchedAt
    ? new Intl.DateTimeFormat(locale, { timeZone: ZONE, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(data.rain.fetchedAt))
    : null

  const sources = [
    { ...OPEN_METEO, name: data?.rain.source ?? 'Open-Meteo Forecast API' },
    { ...OPEN_METEO, name: data?.discharge.source ?? 'Open-Meteo Flood API (GloFAS)' },
  ]

  return (
    <section className="fw-card fw-tech-card" aria-labelledby="home-tech-title">
      <div className="fw-card-head">
        <h2 id="home-tech-title">
          <DashIcon name="pulse" size={18} />
          <span>{t('tech.title')}</span>
        </h2>
        <button
          type="button"
          className="fw-section-link"
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
        >
          <span>{t(expanded ? 'home.hideFullDetails' : 'home.viewFullDetails')}</span>
          <AtlasArrow />
        </button>
      </div>

      <div className="fw-tech-grid">
        {(now?.level != null || now?.rainMm != null) && (
          <div className="fw-tech-col">
            <h3>{t('tech.values')}</h3>
            <dl>
              {now?.level != null && (
                <div>
                  <dt>{t('tech.riskToday')}</dt>
                  <dd><span className="fw-risk-pill" data-level={now.level}>{t('risk.level.' + now.level)}</span></dd>
                </div>
              )}
              {now?.rainMm != null && (
                <div>
                  <dt>{t('tech.rainToday')}</dt>
                  <dd><bdi dir="ltr">{fmt(now.rainMm, 1)} <small>mm</small></bdi></dd>
                </div>
              )}
            </dl>
          </div>
        )}

        <div className="fw-tech-col">
          <h3>{t('home.flowInformation')}</h3>
          <dl>
            {now?.baseline != null && (
              <div>
                <dt>{t('tech.typicalFlow')}</dt>
                <dd><bdi dir="ltr">{fmt(now.baseline)} <small>m³/s</small></bdi></dd>
              </div>
            )}
            {now?.ratio != null && (
              <div>
                <dt>{t('tech.flowRatio')}</dt>
                <dd><bdi dir="ltr">{fmt(now.ratio)} <small>×</small></bdi></dd>
              </div>
            )}
            <div>
              <dt>{t('tech.stream')}</dt>
              <dd>{areaHasVerifiedRiverFlow(area)
                ? <>
                    <bdi>{t('atlas.rivers.' + area.riverName, { defaultValue: area.riverName })}</bdi>
                    {area.experimental && <small className="atlas-river-credit"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer noopener">© OpenStreetMap contributors</a></small>}
                  </>
                : t('location.riverFlowUnverified')}</dd>
            </div>
            <div>
              <dt>{t('tech.sectorCentre')}</dt>
              <dd><bdi dir="ltr">{area.latitude.toFixed(4)}, {area.longitude.toFixed(4)}</bdi></dd>
            </div>
          </dl>
        </div>

        <div className="fw-tech-col">
          <h3>{t('tech.modelReason')}</h3>
          {now?.reason && <p className="fw-tech-reason">{now.reason}</p>}
        </div>
      </div>

      {expanded && (
        <div className="fw-tech-expanded">
          {(peakChance !== null || now?.discharge != null) && (
            <div>
              <h4>{t('tech.values')}</h4>
              <dl>
                {peakChance !== null && (
                  <div>
                    <dt>{t('tech.peakChance')}</dt>
                    <dd><bdi dir="ltr">{`${peakChance}%`}</bdi></dd>
                  </div>
                )}
                {now?.discharge != null && (
                  <div>
                    <dt>{t('tech.riverFlow')}</dt>
                    <dd><bdi dir="ltr">{fmt(now.discharge)} <small>m³/s</small></bdi></dd>
                  </div>
                )}
              </dl>
            </div>
          )}

          <div>
            <h4>{t('tech.source')}</h4>
            <ul>
              {sources.map((source) => (
                <li key={source.name}>
                  <a href={source.url} target="_blank" rel="noreferrer"><bdi>{source.name}</bdi></a>
                  <span className="atlas-tech-licence"> · <bdi>{source.licence}</bdi></span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4>{t('tech.freshness')}</h4>
            <dl>
              {updated && (
                <div>
                  <dt>{t('tech.updated')}</dt>
                  <dd><time dateTime={data?.rain.fetchedAt}>{updated}</time> · <bdi>PKT</bdi></dd>
                </div>
              )}
              {status && (
                <div>
                  <dt>{t('tech.status')}</dt>
                  <dd>{t('tech.statusText.' + status)}</dd>
                </div>
              )}
            </dl>
          </div>

          <div>
            <h4>{t('tech.method')}</h4>
            <p>{t('tech.riskMethod')}</p>
          </div>
        </div>
      )}
    </section>
  )
}

function Outlook({ area, homeArea, fromYou, onBack }: {
  area: Area
  homeArea: Area | undefined
  fromYou: Point | null
  onBack: () => void
}) {
  const { t } = useTranslation()
  const [week, retryWeek] = useResult(() => api.riskWeek(area.id), area.id)
  const [forecast] = useResult<Dashboard>(() => api.dashboard(area.id), area.id)
  const [picked, setPicked] = useState<string | null>(null)

  const data = forecast.state === 'ready' ? forecast.data : null

  useEffect(() => {
    if (!data) {
      setHeaderWeather(null)
      return
    }
    setHeaderWeather({ areaId: area.id, summary: currentHourWeather(data.rain) })
  }, [area.id, data])

  if (week.state === 'loading') {
    return (
      <div className="fw-dash-loading" role="status">
        <div className="fw-skeleton-hero" aria-hidden="true" />
        <div className="fw-skeleton-card" aria-hidden="true" />
        <p>{t('common.loading')}</p>
      </div>
    )
  }

  if (week.state === 'error') {
    return (
      <Banner tone="error">
        {t('risk.loadFailed')}{' '}
        <button type="button" className="atlas-alert-link-button" onClick={retryWeek}>{t('risk.retry')}</button>
      </Banner>
    )
  }

  const days = week.data
  const today = pktDayKey(new Date())
  const date = picked && days.some((day) => day.date === picked) ? picked : today
  const now = days.find((day) => day.date === date)
  const status = worstStatus([
    ...days.map((day) => day.dataStatus),
    ...(data ? [data.rain.status, ...(areaHasVerifiedRiverFlow(area) ? [data.discharge.status] : [])] : []),
  ])
  const chances = (data?.rain.points ?? [])
    .filter((point) => pktDayKey(point.time) === date)
    .map((point) => point.probability)
    .filter((value): value is number => value !== null)
  const peakChance = chances.length ? Math.max(...chances) : null

  const summary = summariseWeek(days, today)
  const heroLevel: RiskLevel | 'unknown' = summary.today ?? 'unknown'

  return (
    <>
      <HeroBanner area={area} homeArea={homeArea} fromYou={fromYou} onBack={onBack} level={heroLevel} data={data} />

      <ConditionsCard
        days={days}
        area={area}
        selected={now}
        date={date}
        chance={peakChance}
        fetchedAt={data?.rain.fetchedAt ?? null}
        status={status}
        onToday={() => setPicked(null)}
      />

      <WeekStrip
        days={days}
        rainSeries={data?.rain ?? null}
        areaId={area.id}
        selected={date}
        onSelect={(next) => {
          setPicked(next === today ? null : next)
          const panel = document.getElementById('home-now')
          if (panel && panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }}
      />

      <div className="fw-mid-grid">
        <AreaDetailsCard area={area} level={now?.level ?? 'unknown'} updatedAt={data?.rain.fetchedAt ?? null} />
        <SafetyResourcesCard areaId={area.id} />
      </div>

      <TechnicalSummaryCard area={area} now={now} peakChance={peakChance} data={data} status={status} />
    </>
  )
}

export function DashboardPage() {
  const { t } = useTranslation()
  const { areas, areaId, setAreaId, error, loading } = useSelectedArea()
  const location = useUserLocation()
  const [search, setSearch] = useSearchParams()
  const searchArea = search.get('area')
  useEffect(() => {
    if (searchArea && areas.some((item) => item.id === searchArea) && areaId !== searchArea) {
      setAreaId(searchArea)
    }
  }, [searchArea, areas, areaId, setAreaId])
  const area = areas.find((item) => item.id === searchArea) ?? areas.find((item) => item.id === areaId)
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
    <div className="atlas-enter fw-dashboard">
      {area ? (
        <>
          <Outlook
            key={area.id}
            area={area}
            homeArea={homeArea}
            fromYou={fromYou}
            onBack={() => homeArea && select(homeArea.id)}
          />
        </>
      ) : loading ? (
        <div className="fw-dash-loading" role="status">
          <div className="fw-skeleton-hero" aria-hidden="true" />
          <p>{t('common.loading')}</p>
        </div>
      ) : (
        <Banner tone="warn">{t(error ? 'risk.areasFailed' : 'risk.noAreas')}</Banner>
      )}
      <p className="fw-dash-disclaimer">{t('common.disclaimer')}</p>
    </div>
  )
}
