import { useTranslation } from 'react-i18next'
import type { RiskAssessment } from '../api/types'
import type { ChartMode as Mode } from '../lib/dashboardChart'

/** The limits the backend's risk rules use (HighDischargeRule, HeavyRainRule). */
const MEDIUM_RATIO = 1.3
const HIGH_RATIO = 2
const HEAVY_RAIN_MM = 50
/** Must match .fw-chart-plot's height in index.css; used to keep the labels from overlapping. */
const PLOT_HEIGHT = 200
const LABEL_GAP = 14

type Zone = { key: string; from: number; to?: number }

/**
 * One column per day: the river's flow compared with its normal monsoon level. The Medium and High
 * ranges are shaded behind the columns and normal flow is a dashed line, so each column shows at a
 * glance which range that day fell in. An area without a verified river gets rainfall instead, with
 * the heavy-rain range shaded. Each column is a button that picks that day, and its label reads the value out.
 */
export function FlowChart({ days, mode, selected, onSelect, dayLabel }: {
  days: RiskAssessment[]
  mode: Mode
  selected: string
  onSelect: (date: string) => void
  dayLabel: (date: string) => string
}) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language === 'ur' ? 'ur-PK' : 'en-PK'
  const one = new Intl.NumberFormat(locale, { maximumFractionDigits: 1, minimumFractionDigits: mode === 'flow' ? 1 : 0 })
  const value = (day: RiskAssessment) => (mode === 'flow' ? day.ratio : day.rainMm)
  const values = days.map(value).filter((v): v is number => v != null)
  const zones: Zone[] = mode === 'flow'
    ? [{ key: 'medium', from: MEDIUM_RATIO, to: HIGH_RATIO }, { key: 'high', from: HIGH_RATIO }]
    : [{ key: 'heavy', from: HEAVY_RAIN_MM }]
  const normal = mode === 'flow' ? 1 : null
  /* Leave room above the highest limit so the top range always shows as a band, not a sliver. */
  const floor = mode === 'flow' ? HIGH_RATIO * 1.3 : HEAVY_RAIN_MM * 1.3
  const top = Math.max(...values, floor) * 1.15
  const share = (v: number) => Math.min(100, (v / top) * 100)
  const pct = (v: number) => `${share(v)}%`
  const unit = (v: number) => (mode === 'flow' ? `${one.format(v)}×` : `${one.format(v)} mm`)
  /** On the column itself rain shows only the number; the title and the heavy-rain range give the unit. */
  const short = (v: number) => (mode === 'flow' ? unit(v) : one.format(v))

  /* Labels sit in the end gutter: one per range (in the middle of its band) and one for normal flow. */
  const labels = [
    ...(normal != null ? [{ key: 'normal', at: normal, text: unit(normal) }] : []),
    ...zones.map((zone) => ({ key: zone.key, at: (zone.from + Math.min(zone.to ?? top, top)) / 2, text: '>' + unit(zone.from) })),
  ].sort((x, y) => x.at - y.at)
  const placed = labels.reduce<(typeof labels[number] & { y: number })[]>((done, label) => {
    const y = Math.max((label.at / top) * PLOT_HEIGHT - 6, 0)
    const below = done.at(-1)?.y ?? -Infinity
    return [...done, { ...label, y: Math.min(Math.max(y, below + LABEL_GAP), PLOT_HEIGHT - LABEL_GAP) }]
  }, [])

  return (
    <figure className="fw-chart" data-mode={mode}>
      <div className="fw-chart-plot">
        {zones.map((zone) => (
          <div
            key={zone.key}
            className="fw-chart-zone"
            data-zone={zone.key}
            style={{ insetBlockEnd: pct(zone.from), blockSize: `${share(zone.to ?? top) - share(zone.from)}%` }}
            aria-hidden="true"
          />
        ))}
        {normal != null && <div className="fw-chart-line" data-line="normal" style={{ insetBlockEnd: pct(normal) }} aria-hidden="true" />}
        <div className="fw-chart-labels" aria-hidden="true">
          {placed.map((label) => (
            <span key={label.key} data-zone={label.key} style={{ insetBlockEnd: label.y }}>
              <strong>{t('home.flow.line.' + label.key)}</strong>
              <bdi dir="ltr">{label.text}</bdi>
            </span>
          ))}
        </div>

        <ol className="fw-chart-bars" aria-label={t(mode === 'flow' ? 'home.flow.title' : 'home.flow.rainTitle')}>
          {days.map((day) => {
            const v = value(day)
            const level = day.level ? t('risk.level.' + day.level) : t('risk.unavailable')
            const name = dayLabel(day.date)
            return (
              <li key={day.date}>
                <button
                  type="button"
                  className="fw-chart-band"
                  data-level={day.level ?? undefined}
                  aria-pressed={day.date === selected}
                  aria-label={v == null
                    ? t('home.flow.barMissing', { day: name })
                    : t('home.flow.bar', { day: name, value: unit(v), level })}
                  onClick={() => onSelect(day.date)}
                >
                  <span className="fw-chart-col" style={{ blockSize: v == null ? '0%' : pct(v) }}>
                    <span className="fw-chart-value" aria-hidden="true"><bdi dir="ltr">{v == null ? '–' : short(v)}</bdi></span>
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </div>

      <ol className="fw-chart-axis" aria-hidden="true">
        {days.map((day) => (
          <li key={day.date} data-selected={day.date === selected ? 'true' : undefined}>{dayLabel(day.date)}</li>
        ))}
      </ol>
    </figure>
  )
}
