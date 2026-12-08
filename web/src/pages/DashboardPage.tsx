import { useEffect, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { api } from '../api/client'
import { areaHasVerifiedRiverFlow, areaLabel, areaPlaceLabel } from '../api/areaLabel'
import type { Area, Dashboard, DataStatus, RiskAssessment, RiskLevel } from '../api/types'
import { AreaSusceptibilityContext } from '../components/AreaSusceptibilityContext'
import { AtlasArrow } from '../components/AtlasUtility'
import { Banner } from '../components/Banner'
import { FloodDecisionCard, ForecastDrillCard } from '../components/FloodDecisionCard'
import { LocationLine } from '../components/LocationLine'
import { SectorMiniMap } from '../components/SectorMiniMap'
import { RiskWarningTriangle, WeatherIcon } from '../components/WeatherIcon'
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

function HeroRiskIcon({ level }: { level: RiskLevel | 'unknown' }) {
  if (level === 'LOW') {
    return (
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
        <circle cx="10" cy="10" r="8.5" fill="#ffffff" fillOpacity=".24" />
        <path d="m6.5 10.3 2.2 2.2 4.8-4.8" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }
  if (level === 'MEDIUM' || level === 'HIGH') {
    return (
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
        <path d="M9 3.5a1.15 1.15 0 0 1 2 0l6.2 10.8a1.15 1.15 0 0 1-1 1.7H3.8a1.15 1.15 0 0 1-1-1.7L9 3.5Z" fill="#ffffff" fillOpacity=".25" />
        <path d="M10 7.2v3.6" stroke="#ffffff" strokeWidth="1.9" strokeLinecap="round" />
        <circle cx="10" cy="13.2" r=".95" fill="#ffffff" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
      <circle cx="10" cy="10" r="8" fill="#ffffff" fillOpacity=".22" />
      <circle cx="10" cy="10" r="2.2" fill="#ffffff" />
    </svg>
  )
}

function StatusCircle({ level }: { level: RiskLevel | 'unknown' }) {
  if (level === 'LOW') {
    return (
      <span className="fw-status-circle" data-level="LOW" aria-hidden="true">
        <svg viewBox="0 0 28 28" width="32" height="32">
          <path d="m7.5 14.5 4.2 4.3 8.8-9" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    )
  }
  if (level === 'MEDIUM' || level === 'HIGH') {
    return (
      <span className="fw-status-circle" data-level={level} aria-hidden="true">
        <svg viewBox="0 0 28 28" width="32" height="32">
          <path d="M14 7.5v8.5" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="14" cy="20.5" r="1.9" fill="#ffffff" />
        </svg>
      </span>
    )
  }
  return (
    <span className="fw-status-circle" data-level="unknown" aria-hidden="true">
      <svg viewBox="0 0 28 28" width="32" height="32">
        <path d="M10.5 11a3.6 3.6 0 0 1 7 1c0 2.2-3.5 2.7-3.5 4.8" fill="none" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="14" cy="20.5" r="1.7" fill="#ffffff" />
      </svg>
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
              <HeroRiskIcon level={level} />
              <span>{t('home.riskBadge', { level: levelLabel })}</span>
            </span>
          )}
          <h1 className="fw-dash-hero-title">{areaPlaceLabel(area, t)}</h1>
          <div className="fw-dash-hero-location">
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <path d="M10 18s6-5.6 6-10A6 6 0 0 0 4 8c0 4.4 6 10 6 10Z" fill="currentColor" />
              <circle cx="10" cy="8" r="2.2" fill="#0f172a" />
            </svg>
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
        <svg className="fw-outlook-wave" viewBox="0 0 600 70" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 36 Q140 12 290 38 T600 26 L600 70 L0 70 Z" fill="currentColor" opacity=".45" />
          <path d="M0 50 Q180 28 360 52 T600 40 L600 70 L0 70 Z" fill="currentColor" opacity=".65" />
        </svg>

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
              <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                <path d="M5 13.5V9.5a5 5 0 0 1 10 0v4l1.5 1.5h-13L5 13.5Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                <path d="M8.4 16.8a1.8 1.8 0 0 0 3.2 0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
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
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path d="M7 15.5h9.5a3.5 3.5 0 0 0 .4-6.98A4.8 4.8 0 0 0 7.6 7.4a3.9 3.9 0 0 0-.6 8.1Z" fill="#94a3b8" />
                <circle cx="9.5" cy="18.5" r="1.15" fill="#0f766e" />
                <circle cx="13" cy="20" r="1.15" fill="#0f766e" />
                <circle cx="16.2" cy="18.5" r="1.15" fill="#0f766e" />
              </svg>
              <span>{t(isToday ? 'home.reading.rain' : 'home.reading.rainDay')}</span>
            </dt>
            <dd>{number.format(selected.rainMm)} <small>mm</small></dd>
          </div>
        )}

        {chance != null && (
          <div>
            <dt>
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path d="M12 3.5S6.5 9.8 6.5 14a5.5 5.5 0 0 0 11 0c0-4.2-5.5-10.5-5.5-10.5Z" fill="#0f766e" />
              </svg>
              <span>{t('home.reading.chance')}</span>
            </dt>
            <dd>{number.format(chance)}<small>%</small></dd>
          </div>
        )}

        {stream && (
          <div>
            <dt>
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path d="M4 9c2.2-1.6 4.4-1.6 6.6 0s4.4 1.6 6.6 0c1-.7 1.9-1.1 2.8-1.2M4 14c2.2-1.6 4.4-1.6 6.6 0s4.4 1.6 6.6 0c1-.7 1.9-1.1 2.8-1.2M4 19c2.2-1.6 4.4-1.6 6.6 0s4.4 1.6 6.6 0c1-.7 1.9-1.1 2.8-1.2" fill="none" stroke="#115e59" strokeWidth="2.1" strokeLinecap="round" />
              </svg>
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
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
            <rect x="2.5" y="3.5" width="15" height="14" rx="2.5" fill="none" stroke="#0f766e" strokeWidth="1.7" />
            <path d="M6 2v3M14 2v3M2.5 8h15" stroke="#0f766e" strokeWidth="1.7" strokeLinecap="round" />
            <path d="M6 11.5h2M10 11.5h2M14 11.5h.5M6 14.5h2M10 14.5h2" stroke="#0f766e" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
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
                <svg className="fw-day-wave" viewBox="0 0 180 42" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M0 24 Q45 8 95 22 T180 16 L180 42 L0 42 Z" fill="currentColor" opacity=".55" />
                  <path d="M0 32 Q65 18 125 32 T180 26 L180 42 L0 42 Z" fill="currentColor" opacity=".8" />
                </svg>

                <div className="fw-day-top">
                  <span className="fw-day-name">{isToday ? t('home.today') : formats.short(day.date)}</span>
                  <span className="fw-day-icon">
                    {level === 'MEDIUM' || level === 'HIGH'
                      ? <RiskWarningTriangle level={level} size={22} />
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
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
            <path d="M10 18s6-5.6 6-10A6 6 0 0 0 4 8c0 4.4 6 10 6 10Z" fill="#0f766e" />
            <circle cx="10" cy="8" r="2.2" fill="#ffffff" />
          </svg>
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
              <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                <path d="M10 18s6-5.6 6-10A6 6 0 0 0 4 8c0 4.4 6 10 6 10Z" fill="#0f766e" />
                <circle cx="10" cy="8" r="2.2" fill="#ffffff" />
              </svg>
              <span>{t('home.locationLabel')}</span>
            </dt>
            <dd>{areaPlaceLabel(area, t)}</dd>
          </div>

          {level !== 'unknown' && (
            <div>
              <dt>
                <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                  <path d="M10 2.5S5 8.1 5 11.7a5 5 0 0 0 10 0C15 8.1 10 2.5 10 2.5Z" fill="#0f766e" />
                </svg>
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
                <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                  <circle cx="10" cy="10" r="7.5" fill="none" stroke="#475569" strokeWidth="1.6" />
                  <path d="M10 5.8v4.5l3 1.8" fill="none" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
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
    { to: '/shelters', key: 'shelter', tone: 'blue' },
    { to: '/safety', key: 'safety', tone: 'blue' },
    { to: '/request-help', key: 'help', tone: 'blue' },
    { to: '/alerts?' + new URLSearchParams({ area: areaId }), key: 'alerts', tone: 'amber' },
  ] as const

  function TileIcon({ id }: { id: (typeof tiles)[number]['key'] }) {
    if (id === 'shelter') {
      return (
        <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
          <path d="M4 13 14 4.8 24 13v10.2a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V13Z" fill="#0f766e" />
        </svg>
      )
    }
    if (id === 'safety') {
      return (
        <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
          <path d="M14 3.5 5.5 7.2v6.4c0 5.5 3.6 10.2 8.5 11.7 4.9-1.5 8.5-6.2 8.5-11.7V7.2L14 3.5Z" fill="#0f766e" />
          <path d="m10.5 14.3 2.4 2.4 4.8-5" fill="none" stroke="#ffffff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    }
    if (id === 'help') {
      return (
        <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
          <path d="M8 18.5V13a6 6 0 1 1 12 0v5.5l2 2.2H6l2-2.2Z" fill="#0f766e" />
          <path d="M11.6 22.5a2.6 2.6 0 0 0 4.8 0" fill="#0f766e" />
        </svg>
      )
    }
    return <RiskWarningTriangle level="MEDIUM" size={28} />
  }

  return (
    <section className="fw-card fw-resources-card" aria-labelledby="home-actions-title">
      <div className="fw-card-head">
        <h2 id="home-actions-title">
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
            <path d="M10 2.4 4 5v4.6c0 4 2.6 7.4 6 8.5 3.4-1.1 6-4.5 6-8.5V5l-6-2.6Z" fill="#0f766e" />
            <circle cx="10" cy="10" r="2.1" fill="#ffffff" />
          </svg>
          <span>{t('home.safetyResources')}</span>
        </h2>
        <Link to="/safety" className="fw-section-link">
          <span>{t('home.quickActions')}</span>
          <AtlasArrow />
        </Link>
      </div>

      <nav aria-label={t('home.actionsLabel')} className="fw-resource-grid">
        {tiles.map((tile) => (
          <Link key={tile.key} to={tile.to} className="fw-resource-tile" data-tone={tile.tone}>
            <span className="fw-resource-icon">
              <TileIcon id={tile.key} />
            </span>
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
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
            <path d="M6.8 6 2.8 10l4 4M13.2 6l4 4-4 4M11.2 4.5 8.8 15.5" fill="none" stroke="#0f766e" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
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

      <FloodDecisionCard area={area} days={days} data={data} today={today} />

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
      <ForecastDrillCard />
      <p className="fw-dash-disclaimer">{t('common.disclaimer')}</p>
    </div>
  )
}
