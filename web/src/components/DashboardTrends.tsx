import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Area,
  AreaChart,
  Bar,
  type BarShapeProps,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { areaHasVerifiedRiverFlow } from '../api/areaLabel'
import type { Area as AreaModel, Dashboard, DataStatus, RiskAssessment } from '../api/types'
import { baselineLabelPosition } from '../lib/riverBaseline'
import { pktDayKey } from '../lib/weather'

interface Props {
  area: AreaModel
  days: RiskAssessment[]
  selectedDate: string
  data: Dashboard | null
  forecastState: 'loading' | 'error' | 'ready'
  onRetry: () => void
}

interface RainChartPoint {
  key: string
  dayIso: string
  label: string
  fullLabel: string
  rainMm: number | null
  probability: number | null
}

interface RiverChartPoint {
  key: string
  dayIso: string
  label: string
  fullLabel: string
  discharge: number | null
  ratio: number | null
}

interface TooltipEntry<T> {
  payload?: T
}

interface CustomTooltipProps<T> {
  active?: boolean
  payload?: TooltipEntry<T>[]
}

function formatDayShort(dayIso: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(dayIso + 'T00:00:00Z'))
}

function formatDayLong(dayIso: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(dayIso + 'T00:00:00Z'))
}

function FeedStatusNotice({ status }: { status: DataStatus }) {
  const { t } = useTranslation()
  if (status === 'SAMPLE') return <p className="fw-trend-notice" data-tone="warn">{t('home.trends.sampleNotice')}</p>
  return null
}

function RainTooltipContent({ active, payload, numberFmt, rainLabel, probLabel }: CustomTooltipProps<RainChartPoint> & {
  numberFmt: Intl.NumberFormat
  rainLabel: string
  probLabel: string
}) {
  const row = active ? payload?.[0]?.payload : undefined
  if (!row) return null
  return (
    <div className="fw-chart-tooltip">
      <strong>{row.fullLabel}</strong>
      <div>
        <span>{probLabel}</span>
        <span>{row.probability != null ? `${Math.round(row.probability)}%` : '—'}</span>
      </div>
      {row.rainMm != null && (
        <div>
          <span>{rainLabel}</span>
          <span>{`${numberFmt.format(row.rainMm)} mm`}</span>
        </div>
      )}
    </div>
  )
}

function RiverTooltipContent({ active, payload, numberFmt, flowLabel, ratioLabel }: CustomTooltipProps<RiverChartPoint> & {
  numberFmt: Intl.NumberFormat
  flowLabel: string
  ratioLabel: string
}) {
  const row = active ? payload?.[0]?.payload : undefined
  if (!row) return null
  return (
    <div className="fw-chart-tooltip">
      <strong>{row.fullLabel}</strong>
      <div>
        <span>{flowLabel}</span>
        <span>{row.discharge != null ? `${numberFmt.format(row.discharge)} m³/s` : '—'}</span>
      </div>
      {row.ratio != null && (
        <div>
          <span>{ratioLabel}</span>
          <span>{`${numberFmt.format(row.ratio)}×`}</span>
        </div>
      )}
    </div>
  )
}

function ThreeDBarShape({ x, y, width, height, payload, isActive, selectedDate }: BarShapeProps & { selectedDate: string }) {
  const prob = (payload as RainChartPoint | undefined)?.probability
  if (x == null || y == null || width == null || width <= 0 || prob == null) {
    return null
  }
  const labelText = `${Math.round(prob)}%`
  const highlighted = Boolean(isActive) || (payload as RainChartPoint | undefined)?.dayIso === selectedDate

  if (height == null || height <= 0) {
    return (
      <text
        x={x + width / 2}
        y={y - 6}
        textAnchor="middle"
        fill={highlighted ? '#0f172a' : '#94a3b8'}
        fontSize={13}
        fontWeight={600}
      >
        {labelText}
      </text>
    )
  }

  const dx = Math.min(8, Math.max(5, width * 0.28))
  const dy = Math.min(6, Math.max(4, dx * 0.68))
  const frontWidth = Math.max(width - dx, 4)

  const front = highlighted ? '#0f766e' : '#149188'
  const top = highlighted ? '#5eead4' : '#7ad3c8'
  const side = highlighted ? '#115e59' : '#0f766e'

  const topPath = `M ${x},${y} L ${x + dx},${y - dy} L ${x + frontWidth + dx},${y - dy} L ${x + frontWidth},${y} Z`
  const sidePath = `M ${x + frontWidth},${y} L ${x + frontWidth + dx},${y - dy} L ${x + frontWidth + dx},${y + height - dy} L ${x + frontWidth},${y + height} Z`

  return (
    <g>
      <rect x={x} y={y} width={frontWidth} height={height} fill={front} />
      <path d={topPath} fill={top} />
      <path d={sidePath} fill={side} />
      <line x1={x} y1={y} x2={x + frontWidth} y2={y} stroke="#ffffff" strokeOpacity={0.35} strokeWidth={1} />
      <text
        x={x + frontWidth / 2 + dx / 2}
        y={y - dy - 6}
        textAnchor="middle"
        fill={highlighted ? '#0f172a' : '#475569'}
        fontSize={13}
        fontWeight={highlighted ? 700 : 600}
      >
        {labelText}
      </text>
    </g>
  )
}

export function DashboardTrends({ area, days, selectedDate, data, forecastState, onRetry }: Props) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language === 'ur' ? 'ur-PK' : 'en-PK'
  const numberFmt = useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }), [locale])
  const flowFmt = useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }), [locale])

  const rainPoints = data?.rain.points ?? null
  const dischargePoints = data?.discharge.points ?? null
  const riverVerified = areaHasVerifiedRiverFlow(area)

  const weekRainData = useMemo<RainChartPoint[]>(() => {
    if (!rainPoints?.length) return []
    const grouped = new Map<string, { rainSum: number; hasRain: boolean; maxProb: number | null }>()
    for (const point of rainPoints) {
      const key = pktDayKey(point.time)
      const entry = grouped.get(key) ?? { rainSum: 0, hasRain: false, maxProb: null }
      if (point.value != null) {
        entry.rainSum += point.value
        entry.hasRain = true
      }
      if (point.probability != null) {
        entry.maxProb = entry.maxProb === null ? point.probability : Math.max(entry.maxProb, point.probability)
      }
      grouped.set(key, entry)
    }

    const orderedDates = days.length ? days.map((day) => day.date) : [...grouped.keys()].sort()
    const dayByDate = new Map(days.map((day) => [day.date, day]))
    return orderedDates
      .filter((dayIso) => grouped.has(dayIso))
      .map((dayIso) => {
        const entry = grouped.get(dayIso)
        const fallbackRain = dayByDate.get(dayIso)?.rainMm ?? null
        const rainMm = entry?.hasRain ? Math.round(entry.rainSum * 10) / 10 : fallbackRain
        return {
          key: dayIso,
          dayIso,
          label: formatDayShort(dayIso, locale),
          fullLabel: formatDayLong(dayIso, locale),
          rainMm,
          probability: entry?.maxProb ?? null,
        }
      })
  }, [rainPoints, days, locale])

  const rainUnavailable = Boolean(data) && (
    data?.rain.status === 'UNAVAILABLE' ||
    !weekRainData.some((point) => point.probability != null || point.rainMm != null)
  )

  const rainYMax = useMemo(() => {
    const maxRain = weekRainData.reduce((acc, row) => Math.max(acc, row.rainMm ?? 0), 0)
    return maxRain <= 0 ? 10 : Math.max(5, Math.ceil(maxRain * 1.25))
  }, [weekRainData])

  const riverData = useMemo<RiverChartPoint[]>(() => {
    if (!dischargePoints?.length) return []
    const dayByDate = new Map(days.map((day) => [day.date, day]))
    return dischargePoints.map((point) => {
      const dayIso = pktDayKey(point.time)
      return {
        key: point.time,
        dayIso,
        label: formatDayShort(dayIso, locale),
        fullLabel: formatDayLong(dayIso, locale),
        discharge: point.value,
        ratio: dayByDate.get(dayIso)?.ratio ?? null,
      }
    })
  }, [dischargePoints, days, locale])

  const riverBaseline = useMemo(() => {
    return days.find((day) => day.baseline != null && day.baseline > 0)?.baseline ?? null
  }, [days])

  const selectedRiverLabel = riverData.find((p) => p.dayIso === selectedDate)?.label ?? null

  const riverUnavailable = Boolean(data) && riverVerified && (
    data?.discharge.status === 'UNAVAILABLE' ||
    !riverData.some((point) => point.discharge != null)
  )

  const riverYMax = useMemo(() => {
    const maxDischarge = riverData.reduce((acc, row) => Math.max(acc, row.discharge ?? 0), 0)
    const riverPeak = Math.max(maxDischarge, riverBaseline ?? 0)
    return riverPeak >= 1 ? Math.ceil(riverPeak * 1.25) : riverPeak > 0 ? Number((riverPeak * 1.25).toFixed(2)) : 1
  }, [riverData, riverBaseline])

  const riverBaselineLabelPos = useMemo(
    () => baselineLabelPosition(riverData.map((point) => point.discharge), riverBaseline, riverYMax),
    [riverData, riverBaseline, riverYMax],
  )

  return (
    <section className="fw-trends-ledger" aria-label={t('home.trends.rainTitle')}>
      <article className="fw-trend-panel" aria-labelledby="fw-rain-chart-title">
        <div className="fw-trend-head">
          <div className="fw-trend-title-wrap">
            <h2 id="fw-rain-chart-title">
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                <path d="M12 3.5S6.5 9.8 6.5 14a5.5 5.5 0 0 0 11 0c0-4.2-5.5-10.5-5.5-10.5Z" fill="#0f766e" fillOpacity=".18" stroke="#0f766e" strokeWidth="1.8" />
              </svg>
              <span>{t('home.trends.rainTitle')}</span>
            </h2>
          </div>
        </div>

        {forecastState === 'loading' ? (
          <div className="fw-chart-skeleton" role="status" aria-label={t('common.loading')} />
        ) : forecastState === 'error' ? (
          <div className="fw-trend-alert" data-tone="warn" role="alert">
            <p>{t('home.trends.feedLoadFailed')}</p>
            <button type="button" className="atlas-alert-link-button" onClick={onRetry}>{t('risk.retry')}</button>
          </div>
        ) : rainUnavailable ? (
          <div className="fw-trend-alert" data-tone="warn" role="status">
            <p>{t('home.trends.rainCardMissing')}</p>
          </div>
        ) : (
          <>
            <div className="fw-chart-legend">
              <span className="fw-chart-legend-item">
                <span className="fw-legend-swatch" data-kind="bar" aria-hidden="true" />
                <span>{t('home.trends.probLegend')}</span>
              </span>
              <span className="fw-chart-legend-item">
                <span className="fw-legend-swatch" data-kind="rain-line" aria-hidden="true" />
                <span>{t('home.trends.rainLegend')}</span>
              </span>
            </div>
            <div className="fw-chart-plot fw-chart-plot-trend">
              <ResponsiveContainer width="100%" height={240} initialDimension={{ width: 520, height: 240 }}>
                <ComposedChart data={weekRainData} margin={{ top: 32, right: 8, left: -4, bottom: 0 }}>
                  <CartesianGrid stroke="#eef1f5" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#475569', fontSize: 13, fontWeight: 500 }}
                    tickLine={false}
                    axisLine={{ stroke: '#cbd5e1' }}
                    minTickGap={16}
                  />
                  <YAxis
                    yAxisId="prob"
                    domain={[0, 100]}
                    ticks={[0, 25, 50, 75, 100]}
                    tick={{ fill: '#475569', fontSize: 13, fontWeight: 500 }}
                    tickLine={false}
                    axisLine={false}
                    unit="%"
                    width={50}
                  />
                  <YAxis
                    yAxisId="rain"
                    orientation="right"
                    domain={[0, rainYMax]}
                    tick={{ fill: '#0f172a', fontSize: 12, fontWeight: 500 }}
                    tickLine={false}
                    axisLine={false}
                    unit=" mm"
                    width={58}
                  />
                  <ReferenceLine yAxisId="prob" y={50} zIndex={-50} stroke="#e2e8f0" strokeDasharray="3 3" />
                  <Tooltip
                    cursor={{ fill: 'rgba(15, 118, 110, 0.06)' }}
                    content={
                      <RainTooltipContent
                        numberFmt={numberFmt}
                        rainLabel={t('home.trends.rainLegend')}
                        probLabel={t('home.trends.probLegend')}
                      />
                    }
                  />
                  <Bar
                    yAxisId="prob"
                    dataKey="probability"
                    zIndex={550}
                    maxBarSize={34}
                    isAnimationActive={false}
                    shape={(props: BarShapeProps) => <ThreeDBarShape {...props} selectedDate={selectedDate} />}
                  />
                  <Line
                    yAxisId="rain"
                    type="monotone"
                    dataKey="rainMm"
                    zIndex={600}
                    stroke="#0f172a"
                    strokeWidth={2.4}
                    dot={{ r: 4, fill: '#ffffff', stroke: '#0f172a', strokeWidth: 2 }}
                    activeDot={{ r: 5.5, fill: '#0f172a', stroke: '#ffffff', strokeWidth: 2 }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </>
        )}

        {data && <FeedStatusNotice status={data.rain.status} />}
      </article>

      <article className="fw-trend-panel" aria-labelledby="fw-river-chart-title">
        <div className="fw-trend-head">
          <div className="fw-trend-title-wrap">
            <h2 id="fw-river-chart-title">
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                <path d="M3 9c2.2-1.8 4.4-1.8 6.6 0s4.4 1.8 6.6 0 3.3-1.3 4.8-.8M3 14.5c2.2-1.8 4.4-1.8 6.6 0s4.4 1.8 6.6 0 3.3-1.3 4.8-.8" fill="none" stroke="#0f766e" strokeWidth="1.9" strokeLinecap="round" />
              </svg>
              <span>{t('home.trends.riverTitle')}</span>
            </h2>
          </div>
        </div>

        {!riverVerified ? (
          <div className="fw-trend-alert" data-tone="info" role="status">
            <p>{t('home.trends.riverUnverified')}</p>
          </div>
        ) : forecastState === 'loading' ? (
          <div className="fw-chart-skeleton" role="status" aria-label={t('common.loading')} />
        ) : forecastState === 'error' ? (
          <div className="fw-trend-alert" data-tone="warn" role="alert">
            <p>{t('home.trends.feedLoadFailed')}</p>
            <button type="button" className="atlas-alert-link-button" onClick={onRetry}>{t('risk.retry')}</button>
          </div>
        ) : riverUnavailable ? (
          <div className="fw-trend-alert" data-tone="warn" role="status">
            <p>{t('home.trends.riverCardMissing')}</p>
          </div>
        ) : (
          <>
            <div className="fw-chart-legend">
              <span className="fw-chart-legend-item">
                <span className="fw-legend-swatch" data-kind="river-line" aria-hidden="true" />
                <span>{t('home.trends.dischargeLegend')}</span>
              </span>
              {riverBaseline != null && (
                <span className="fw-chart-legend-item">
                  <span className="fw-legend-swatch" data-kind="baseline" aria-hidden="true" />
                  <span>{t('home.trends.baselineLegend', { value: flowFmt.format(riverBaseline) })}</span>
                </span>
              )}
            </div>
            <div className="fw-chart-plot fw-chart-plot-trend">
              <ResponsiveContainer width="100%" height={240} initialDimension={{ width: 520, height: 240 }}>
                <AreaChart data={riverData} margin={{ top: 24, right: 14, left: -4, bottom: 0 }}>
                  <CartesianGrid stroke="#eef1f5" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#475569', fontSize: 13, fontWeight: 500 }}
                    tickLine={false}
                    axisLine={{ stroke: '#cbd5e1' }}
                    minTickGap={16}
                  />
                  <YAxis
                    domain={[0, riverYMax]}
                    tick={{ fill: '#475569', fontSize: 13, fontWeight: 500 }}
                    tickLine={false}
                    axisLine={false}
                    width={54}
                  />
                  <Tooltip
                    content={
                      <RiverTooltipContent
                        numberFmt={flowFmt}
                        flowLabel={t('home.trends.dischargeLegend')}
                        ratioLabel={t('tech.flowRatio')}
                      />
                    }
                  />
                  {selectedRiverLabel && (
                    <ReferenceLine
                      x={selectedRiverLabel}
                      zIndex={-50}
                      stroke="#94a3b8"
                      strokeDasharray="2 3"
                      strokeWidth={1.25}
                    />
                  )}
                  {riverBaseline != null && (
                    <ReferenceLine
                      y={riverBaseline}
                      stroke="#0f172a"
                      strokeDasharray="4 4"
                      strokeWidth={1.6}
                      label={{
                        value: t('home.trends.baselineShort', { value: flowFmt.format(riverBaseline) }),
                        position: riverBaselineLabelPos,
                        offset: 6,
                        fill: '#0f172a',
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="discharge"
                    stroke="#0f766e"
                    strokeWidth={2.2}
                    fill="#e8f3f1"
                    fillOpacity={0.7}
                    dot={{ r: 3.5, fill: '#ffffff', stroke: '#0f766e', strokeWidth: 2 }}
                    activeDot={{ r: 5, fill: '#0f766e', stroke: '#ffffff', strokeWidth: 2 }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </>
        )}

        {data && riverVerified && <FeedStatusNotice status={data.discharge.status} />}
      </article>
    </section>
  )
}
