import { useEffect, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { areaHasVerifiedRiverFlow, areaPlaceLabel } from '../api/areaLabel'
import { api } from '../api/client'
import type { Area, RiskAssessment, RiskLevel, Shelter } from '../api/types'
import { AtlasArrow } from '../components/AtlasUtility'
import { Banner } from '../components/Banner'
import { DashIcon } from '../components/DashIcon'
import { DirectionsMenu } from '../components/Directions'
import { StatusBadge } from '../components/StatusBadge'
import { useSelectedArea } from '../hooks/useSelectedArea'
import { levelIcon } from '../lib/dashboardChart'
import { distanceKm } from '../lib/distance'
import { useUserLocation, type Point } from '../lib/location'

type Forecast = { days: RiskAssessment[] } | { failed: true }
type Level = RiskLevel | 'unknown'

/** The limits the backend's rules use (HighDischargeRule, HeavyRainRule). */
const HIGH_RATIO = 2
const MEDIUM_RATIO = 1.3
const HEAVY_RAIN_MM = 50

function useFormats() {
  const { i18n } = useTranslation()
  const locale = i18n.language === 'ur' ? 'ur-PK' : 'en-PK'
  // The API returns a Pakistan calendar date. Format it in UTC so the day never shifts.
  const date = (value: string) => new Date(value + 'T00:00:00Z')
  const tab = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', timeZone: 'UTC' })
  const long = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  const one = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  return {
    tab: (value: string) => tab.format(date(value)),
    long: (value: string) => long.format(date(value)),
    number: (value: number) => number.format(value),
    one: (value: number) => one.format(value),
  }
}

/* ---------- The week ribbon ---------- */

/** Seven segments in a row, one per day, coloured by level: the week at a glance and the day picker in one. */
function WeekRibbon({ days, selected, onSelect }: { days: RiskAssessment[]; selected: string; onSelect: (date: string) => void }) {
  const { t } = useTranslation()
  const formats = useFormats()
  return (
    <ol className="fw-ribbon" aria-label={t('risk.week')}>
      {days.map((day, index) => (
        <li key={day.date}>
          <button
            type="button"
            className="fw-ribbon-day"
            data-level={day.level ?? undefined}
            aria-pressed={day.date === selected}
            aria-controls="risk-detail"
            onClick={() => onSelect(day.date)}
          >
            <span className="fw-ribbon-bar" aria-hidden="true" />
            <time dateTime={day.date}>{index === 0 ? t('home.today') : formats.tab(day.date)}</time>
            <span className="fw-ribbon-level">{t('risk.level.' + (day.level ?? 'unknown'))}</span>
          </button>
        </li>
      ))}
    </ol>
  )
}

/* ---------- Verdict: the level in words, with what to do ---------- */

const ACTIONS: Record<Level, { key: string; to?: string; href?: string }[]> = {
  HIGH: [{ key: 'moveAway' }, { key: 'bag' }, { key: 'shelter', to: '/shelters' }, { key: 'call', href: 'tel:1122' }],
  MEDIUM: [{ key: 'bag' }, { key: 'avoidRoads' }, { key: 'checkLater' }, { key: 'knowShelter', to: '/shelters' }],
  LOW: [{ key: 'normal' }, { key: 'watchRain' }, { key: 'knowShelter', to: '/shelters' }],
  unknown: [{ key: 'pmd', href: 'https://ffd.pmd.gov.pk/' }, { key: 'watchRain' }, { key: 'knowShelter', to: '/shelters' }],
}

function RiskVerdict({ day, area }: { day: RiskAssessment; area: Area }) {
  const { t } = useTranslation()
  const formats = useFormats()
  const level: Level = day.level ?? 'unknown'
  const rainOnly = day.rainMm != null && (!areaHasVerifiedRiverFlow(area) || day.discharge == null || day.baseline == null)
  const actions = rainOnly ? ACTIONS.unknown : ACTIONS[level]

  return (
    <section id="risk-detail" className="fw-outlook-card fw-verdict" data-level={rainOnly ? 'unknown' : level} aria-labelledby="risk-day">
      <div className="fw-outlook-main" aria-live="polite">
        <span className="fw-status-circle" data-level={rainOnly ? 'unknown' : level} aria-hidden="true">
          <DashIcon name={levelIcon(rainOnly ? 'unknown' : level)} size={28} strokeWidth={2} />
        </span>
        <div className="fw-outlook-copy">
          <p className="fw-outlook-meta"><time dateTime={day.date}>{formats.long(day.date)}</time></p>
          <h2 id="risk-day">
            {rainOnly ? t('risk.rainOnlyTitle') : level === 'unknown'
              ? t('risk.dayUnknown')
              : <Trans i18nKey="risk.dayTitle" values={{ level: t('risk.level.' + level) }} components={{ level: <span className="fw-outlook-word" data-level={level} /> }} />}
          </h2>
          <p className="fw-outlook-action">
            {rainOnly ? t('risk.rainOnlyVerdict') : level === 'unknown'
              ? t(day.discharge == null ? 'risk.missingFlow' : 'risk.missingComparison')
              : t('risk.plain.summary.' + level)}
          </p>
          {day.dataStatus !== 'LIVE' && (
            <div className="fw-verdict-status">
              <StatusBadge status={day.dataStatus} />
              {day.dataStatus === 'CACHED' && <span>{t('risk.cachedHelp')}</span>}
              {day.dataStatus === 'SAMPLE' && <span data-tone="warn">{t('risk.sampleHelp')}</span>}
            </div>
          )}
          <div className="fw-outlook-buttons">
            <Link to={'/alerts?' + new URLSearchParams({ area: area.id })} className="fw-alerts-pill">
              <DashIcon name="bell" size={16} />
              <span>{t('alerts.follow')}</span>
              <AtlasArrow />
            </Link>
            <a href="https://ffd.pmd.gov.pk/" target="_blank" rel="noreferrer" className="fw-section-link">
              {t('risk.bulletins')} <AtlasArrow diagonal />
            </a>
          </div>
        </div>
      </div>

      <section className="fw-todo" data-level={rainOnly ? 'unknown' : level} aria-labelledby="risk-next-actions">
        <h3 id="risk-next-actions" className="fw-todo-title">{t('risk.todo.title')}</h3>
        <ul className="fw-todo-list">
          {actions.map((item) => {
            const body = (
              <>
                <span className="fw-todo-mark" aria-hidden="true"><DashIcon name="check" size={14} strokeWidth={2.6} /></span>
                <span>{t('risk.todo.' + item.key)}</span>
                {(item.to || item.href) && <AtlasArrow diagonal={item.href?.startsWith('http')} />}
              </>
            )
            return (
              <li key={item.key}>
                {item.to ? <Link to={item.to} className="fw-todo-item">{body}</Link>
                  : item.href ? <a href={item.href} className="fw-todo-item" {...(item.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>{body}</a>
                  : <span className="fw-todo-item">{body}</span>}
              </li>
            )
          })}
        </ul>
      </section>
    </section>
  )
}

/* ---------- Instruments: the numbers, drawn ---------- */

/** Spreads two labels apart when their lines sit too close, keeping each next to its own line. */
function spread(a: number, b: number, gap: number): [number, number] {
  if (Math.abs(a - b) >= gap) return [a, b]
  const mid = (a + b) / 2
  return a <= b ? [mid - gap / 2, mid + gap / 2] : [mid + gap / 2, mid - gap / 2]
}

/**
 * A painted river gauge post, the kind fixed beside bridges and nullahs. The bands are the backend's
 * limits in this stream's own units (1.3× and 2× its typical monsoon flow), the dashed line is the
 * typical flow and the water stands at the modeled flow for the picked day.
 */
function RiverPost({ day }: { day: RiskAssessment }) {
  const { t } = useTranslation()
  const formats = useFormats()
  const { discharge, baseline, ratio } = day
  if (discharge == null || baseline == null || baseline <= 0) {
    return <p className="fw-instrument-empty">{t('risk.numbers.noFlow')}</p>
  }
  const top = Math.max(baseline * 2.7, discharge * 1.15)
  const BOTTOM = 276
  const TOP = 24
  const y = (v: number) => BOTTOM - (Math.min(v, top) / top) * (BOTTOM - TOP)
  const yMedium = y(baseline * MEDIUM_RATIO)
  const yHigh = y(baseline * HIGH_RATIO)
  const yUsual = y(baseline)
  const yWater = y(discharge)
  const [labelWater, labelUsual] = spread(yWater, yUsual, 30)
  const ticks = Array.from({ length: 13 }, (_, index) => TOP + ((BOTTOM - TOP) / 12) * index)
  const unit = 'm³/s'

  return (
    <svg className="fw-post" viewBox="0 0 260 296" role="img" aria-label={t('risk.numbers.postLabel', {
      today: formats.number(discharge), usual: formats.number(baseline), ratio: ratio == null ? '–' : formats.one(ratio),
    })}>
      {/* Water first, so the post stands in it. */}
      <rect x="0" y={yWater} width="260" height={BOTTOM - yWater} className="fw-post-water" data-level={day.level ?? undefined} />
      <path d={`M0 ${yWater} q 16 -5 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 32 0`} className="fw-post-wave" data-level={day.level ?? undefined} />

      {/* The post: three painted bands with the E-shaped marks of a real staff gauge. */}
      <rect x="64" y={TOP} width="36" height={yHigh - TOP} className="fw-post-band" data-zone="HIGH" />
      <rect x="64" y={yHigh} width="36" height={yMedium - yHigh} className="fw-post-band" data-zone="MEDIUM" />
      <rect x="64" y={yMedium} width="36" height={BOTTOM - yMedium} className="fw-post-band" data-zone="LOW" />
      {ticks.map((tickY, index) => (
        <rect key={tickY} x="64" y={tickY - 1} width={index % 2 === 0 ? 18 : 10} height="2" className="fw-post-tick" />
      ))}
      <rect x="64" y={TOP} width="36" height={BOTTOM - TOP} className="fw-post-frame" />
      <line x1="40" x2="124" y1={BOTTOM} y2={BOTTOM} className="fw-post-ground" />

      {/* Band names on the left, read like the paint on the post. */}
      <text x="56" y={(TOP + yHigh) / 2} className="fw-post-zone" data-zone="HIGH" textAnchor="end" dominantBaseline="middle">{t('risk.gauge.zone.HIGH')}</text>
      <text x="56" y={(yHigh + yMedium) / 2} className="fw-post-zone" data-zone="MEDIUM" textAnchor="end" dominantBaseline="middle">{t('risk.gauge.zone.MEDIUM')}</text>
      <text x="56" y={(yMedium + BOTTOM) / 2} className="fw-post-zone" data-zone="LOW" textAnchor="end" dominantBaseline="middle">{t('risk.gauge.zone.LOW')}</text>

      {/* Usual flow: a dashed line across the post. */}
      <line x1="58" x2="150" y1={yUsual} y2={yUsual} className="fw-post-usual" />
      <line x1="150" x2="158" y1={yUsual} y2={labelUsual} className="fw-post-leader" />
      <text x="162" y={labelUsual - 5} className="fw-post-label-name">{t('risk.numbers.usual')}</text>
      <text x="162" y={labelUsual + 9} className="fw-post-label-value"><tspan>{formats.number(baseline)}</tspan> {unit}</text>

      {/* Today's water line. */}
      <line x1="100" x2="150" y1={yWater} y2={yWater} className="fw-post-today" />
      <line x1="150" x2="158" y1={yWater} y2={labelWater} className="fw-post-leader" />
      <text x="162" y={labelWater - 5} className="fw-post-label-name" data-strong="true">{t('risk.numbers.today')}</text>
      <text x="162" y={labelWater + 9} className="fw-post-label-value" data-strong="true"><tspan>{formats.number(discharge)}</tspan> {unit}</text>
    </svg>
  )
}

/** A rain gauge: a measuring cylinder with a mm scale, filled to the rain expected, with the 50 mm heavy-rain mark. */
function RainGauge({ day }: { day: RiskAssessment }) {
  const { t } = useTranslation()
  const formats = useFormats()
  const rain = day.rainMm
  const max = Math.max(80, Math.ceil(((rain ?? 0) * 1.15) / 20) * 20)
  const BOTTOM = 272
  const TOP = 44
  const y = (v: number) => BOTTOM - (Math.min(v, max) / max) * (BOTTOM - TOP)
  const step = max <= 100 ? 10 : 20
  const ticks = Array.from({ length: max / step + 1 }, (_, index) => index * step)
  const yHeavy = y(HEAVY_RAIN_MM)
  const yRain = rain == null ? BOTTOM : y(rain)

  return (
    <svg className="fw-rain" viewBox="0 0 200 296" role="img" aria-label={rain == null
      ? t('risk.numbers.rainMissing')
      : t('risk.numbers.rainLabel', { mm: formats.one(rain) })}>
      {/* Funnel and cylinder. */}
      <path d="M52 16 H128 L104 40 H76 Z" className="fw-rain-funnel" />
      {rain != null && rain > 0 && (
        <rect x="76" y={yRain} width="28" height={BOTTOM - yRain} className="fw-rain-water" data-over={rain > HEAVY_RAIN_MM ? 'true' : undefined} />
      )}
      <path d={`M76 40 V${BOTTOM} a4 4 0 0 0 4 4 h20 a4 4 0 0 0 4 -4 V40`} className="fw-rain-tube" />
      {ticks.map((mm) => (
        <g key={mm}>
          <line x1={mm % (step * 2) === 0 ? 64 : 68} x2="76" y1={y(mm)} y2={y(mm)} className="fw-rain-tick" />
          {mm % (step * 2) === 0 && <text x="60" y={y(mm)} className="fw-rain-scale" textAnchor="end" dominantBaseline="middle">{formats.number(mm)}</text>}
        </g>
      ))}
      <text x="60" y="30" className="fw-rain-scale" textAnchor="end">mm</text>

      {/* The heavy-rain mark. */}
      <line x1="72" x2="140" y1={yHeavy} y2={yHeavy} className="fw-rain-heavy" />
      <text x="144" y={yHeavy - 4} className="fw-post-label-name" data-zone="MEDIUM">{t('risk.numbers.heavy')}</text>
      <text x="144" y={yHeavy + 10} className="fw-post-label-value">50 mm</text>

      {/* The day's rain. */}
      {rain != null && Math.abs(yRain - yHeavy) > 26 && (
        <>
          <line x1="104" x2="140" y1={yRain} y2={yRain} className="fw-post-today" />
          <text x="144" y={yRain - 4} className="fw-post-label-name" data-strong="true">{t('risk.numbers.expected')}</text>
          <text x="144" y={yRain + 10} className="fw-post-label-value" data-strong="true"><tspan>{formats.one(rain)}</tspan> mm</text>
        </>
      )}
    </svg>
  )
}

function RiskInstruments({ day, flow }: { day: RiskAssessment; flow: boolean }) {
  const { t } = useTranslation()
  const formats = useFormats()
  const ratio = day.ratio
  return (
    <section className="fw-card fw-instruments" aria-labelledby="risk-numbers-title">
      <div className="fw-card-head">
        <h2 id="risk-numbers-title">{t('risk.numbers.title')}</h2>
      </div>
      <div className="fw-instrument-grid" data-flow={flow ? 'true' : undefined}>
        {flow && (
          <figure className="fw-instrument">
            <figcaption>
              <span>{t('risk.numbers.riverTitle')}</span>
              <strong>{ratio == null ? t('risk.unavailable') : t('risk.numbers.ratio', { ratio: formats.one(ratio) })}</strong>
            </figcaption>
            <RiverPost day={day} />
            <p className="fw-instrument-note">{t('risk.numbers.riverNote')}</p>
          </figure>
        )}
        <figure className="fw-instrument">
          <figcaption>
            <span>{t('risk.numbers.rainTitle')}</span>
            <strong>{day.rainMm == null ? t('risk.unavailable') : <bdi dir="ltr">{formats.one(day.rainMm)} mm</bdi>}</strong>
          </figcaption>
          <RainGauge day={day} />
          <p className="fw-instrument-note">{t(flow ? 'risk.numbers.rainNote' : 'risk.numbers.rainOnlyNote')}</p>
        </figure>
      </div>
      {day.reason && <p className="fw-instrument-reason"><DashIcon name="pulse" size={16} /><bdi dir="ltr" lang="en">{day.reason}</bdi></p>}
    </section>
  )
}

/* ---------- Nearest shelter ---------- */

function NearestShelter({ area, urgent }: { area: Area; urgent: boolean }) {
  const { t } = useTranslation()
  const formats = useFormats()
  const location = useUserLocation()
  const here: Point | null = location.status === 'ready' ? location.point : null
  const from = here ?? { lat: area.latitude, lon: area.longitude }
  const [result, setResult] = useState<{ key: string; shelters: Shelter[] | null }>({ key: '', shelters: null })
  const key = `${area.id}:${from.lat}:${from.lon}`

  useEffect(() => {
    let current = true
    api.shelters(area.id, from)
      .then((list) => { if (current) setResult({ key, shelters: list }) })
      .catch(() => { if (current) setResult({ key, shelters: [] }) })
    return () => { current = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const shelters = result.key === key ? result.shelters : null
  const shelter = shelters?.find((item) => item.status === 'OPEN' && !item.sample)
  const km = shelter ? distanceKm(from, { lat: shelter.latitude, lon: shelter.longitude }) : null

  return (
    <section className="fw-card fw-shelter" data-urgent={urgent ? 'true' : undefined} aria-labelledby="risk-shelter-title">
      <div className="fw-card-head">
        <h2 id="risk-shelter-title">{t('risk.shelter.title')}</h2>
        <Link to="/shelters" className="fw-section-link">{t('home.allShelters')} <AtlasArrow /></Link>
      </div>
      {shelters === null && <div className="fw-shelter-skeleton" aria-hidden="true" />}
      {shelters !== null && !shelter && <p className="fw-card-note">{t('risk.shelter.none')}</p>}
      {shelter && km != null && (
        <div className="fw-shelter-body">
          <div className="fw-shelter-walk" aria-hidden="true">
            <span className="fw-shelter-dot" data-end="from" />
            <span className="fw-shelter-path" />
            <span className="fw-shelter-dot" data-end="to"><DashIcon name="home" size={14} /></span>
          </div>
          <div className="fw-shelter-copy">
            <p className="fw-shelter-name">{shelter.name}</p>
            <p className="fw-shelter-meta">
              <span className="fw-shelter-status" data-status={shelter.status}>{t('shelterStatus.' + shelter.status)}</span>
              {shelter.capacity > 0 && <span>{t('shelters.capacity')}: <bdi dir="ltr">{formats.number(shelter.capacity)}</bdi></span>}
            </p>
            <p className="fw-shelter-distance">
              <strong><bdi dir="ltr">{formats.one(km)} km</bdi></strong>
              <span>{t(here ? 'risk.shelter.fromYou' : 'risk.shelter.fromCentre')}</span>
            </p>
            <div className="fw-shelter-actions">
              <DirectionsMenu shelter={shelter} from={here} />
            </div>
          </div>
        </div>
      )}
      <p className="fw-card-note fw-shelter-note">{t('risk.shelter.note')}</p>
    </section>
  )
}

/* ---------- Go-bag ---------- */

const BAG = ['id', 'medicine', 'phone', 'water', 'cash', 'torch', 'papers'] as const
const BAG_KEY = 'floodwatch.goBag'

function readBag(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(BAG_KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter((item) => typeof item === 'string') : []
  } catch {
    return []
  }
}

/** A go-bag checklist people tick on their own phone; the segmented bar shows how ready they are. */
function GoBag() {
  const { t } = useTranslation()
  const [packed, setPacked] = useState<string[]>(readBag)

  function toggle(item: string) {
    const next = packed.includes(item) ? packed.filter((value) => value !== item) : [...packed, item]
    setPacked(next)
    try {
      localStorage.setItem(BAG_KEY, JSON.stringify(next))
    } catch {
      /* private mode: the ticks last until the page closes */
    }
  }

  const count = BAG.filter((item) => packed.includes(item)).length
  return (
    <section className="fw-card fw-bag" aria-labelledby="risk-bag-title">
      <div className="fw-card-head">
        <h2 id="risk-bag-title">{t('risk.bag.title')}</h2>
        <span className="fw-bag-count" aria-live="polite">{t('risk.bag.count', { count, total: BAG.length })}</span>
      </div>
      <ol className="fw-bag-meter" aria-hidden="true">
        {BAG.map((item) => <li key={item} data-packed={packed.includes(item) ? 'true' : undefined} />)}
      </ol>
      <ul className="fw-bag-list">
        {BAG.map((item) => (
          <li key={item}>
            <label className="fw-bag-item">
              <input type="checkbox" checked={packed.includes(item)} onChange={() => toggle(item)} />
              <span className="fw-bag-box" aria-hidden="true"><DashIcon name="check" size={12} strokeWidth={3} /></span>
              <span>{t('risk.bag.items.' + item)}</span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  )
}

/* ---------- Flood-prone share ---------- */

/** Long-term flood-proneness as a 10 × 10 grid of land squares: each square is 1% of the area. Not a forecast. */
function RiskSusceptibility({ area }: { area: Area }) {
  const { t } = useTranslation()
  const share = area.highSusceptibilitySharePct
  if (share == null) return null
  const filled = Math.round(Math.min(100, Math.max(0, share)))
  return (
    <section className="fw-card fw-prone" aria-labelledby="risk-prone-title">
      <div className="fw-prone-grid" role="img" aria-label={t('risk.plain.prone', { share: share.toFixed(1) })}>
        {Array.from({ length: 100 }, (_, index) => <span key={index} data-filled={index < filled ? 'true' : undefined} />)}
      </div>
      <div className="fw-prone-copy">
        <h2 id="risk-prone-title">{t('risk.plain.proneTitle')}</h2>
        <p className="fw-prone-figure"><bdi dir="ltr">{share.toFixed(1)}%</bdi></p>
        <p className="fw-prone-lead">{t('risk.plain.prone', { share: share.toFixed(1) })}</p>
        <p className="fw-prone-key"><span aria-hidden="true" />{t('risk.plain.proneKey')}</p>
        <p className="fw-card-note">{t('location.highSusceptibilityNote')}</p>
      </div>
    </section>
  )
}

/* ---------- Page ---------- */

function RiskForecast({ area, flow, selectedDate, onSelectDate }: {
  area: Area
  flow: boolean
  selectedDate: string | null
  onSelectDate: (date: string) => void
}) {
  const { t } = useTranslation()
  const [forecast, setForecast] = useState<Forecast | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    api.riskWeek(area.id)
      .then((days) => { if (current) setForecast({ days }) })
      .catch(() => { if (current) setForecast({ failed: true }) })
    return () => { current = false }
  }, [area.id, attempt])

  if (!forecast) {
    return (
      <div className="fw-dash-loading" role="status">
        <div className="fw-skeleton-card" aria-hidden="true" />
        <p>{t('common.loading')}</p>
      </div>
    )
  }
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
  if (!selected) return <p className="fw-card fw-card-note">{t('risk.noForecast')}</p>

  return (
    <>
      <WeekRibbon days={forecast.days} selected={selected.date} onSelect={onSelectDate} />
      <RiskVerdict day={selected} area={area} />
      <RiskInstruments day={selected} flow={flow} />
      <div className="fw-mid-grid fw-risk-grid">
        <NearestShelter area={area} urgent={selected.level === 'HIGH'} />
        <GoBag />
      </div>
      <RiskSusceptibility area={area} />
    </>
  )
}

export function RiskPage() {
  const { t } = useTranslation()
  const { areas, areaId: savedArea, setAreaId, error, loading } = useSelectedArea()
  const [search, setSearch] = useSearchParams()
  const requestedArea = search.get('area')
  const requestedValid = areas.some((area) => area.id === requestedArea)

  // A link with ?area= picks that area for the whole app (so the top bar shows it), then the
  // parameter is dropped so a later pick in the top bar takes effect here too.
  useEffect(() => {
    if (!requestedArea || !requestedValid) return
    if (savedArea !== requestedArea) setAreaId(requestedArea)
    setSearch((previous) => {
      const next = new URLSearchParams(previous)
      next.delete('area')
      return next
    }, { replace: true })
  }, [requestedArea, requestedValid, savedArea, setAreaId, setSearch])

  const areaId = requestedValid ? requestedArea : savedArea
  const area = areas.find((item) => item.id === areaId)
  const flow = area ? areaHasVerifiedRiverFlow(area) : false

  return (
    <div className="atlas-enter fw-dashboard fw-risk">
      <header className="fw-risk-head">
        <h1>{t('risk.title')}</h1>
        {area && (
          <p>
            <DashIcon name="pin" size={16} />
            <span>
              {areaPlaceLabel(area, t)} · {t('tech.stream')}:{' '}
              {flow ? <bdi>{t('atlas.rivers.' + area.riverName, { defaultValue: area.riverName })}</bdi> : t('location.riverFlowUnverified')}
              {flow && area.experimental && (
                <small className="atlas-river-credit">
                  <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer noopener">© OpenStreetMap contributors</a>
                </small>
              )}
            </span>
          </p>
        )}
      </header>
      {loading && !area && <p role="status" className="fw-card-note">{t('common.loading')}</p>}
      {error && <Banner tone="error">{t('risk.areasFailed')}</Banner>}
      {!loading && !error && areas.length === 0 && <p className="fw-card fw-card-note">{t('risk.noAreas')}</p>}
      {area && (
        <RiskForecast key={area.id} area={area} flow={flow} selectedDate={search.get('date')} onSelectDate={(date) => setSearch({ date }, { replace: true })} />
      )}
      <p className="fw-dash-disclaimer">{t('common.disclaimer')}</p>
    </div>
  )
}
