import type { DataStatus, ForecastSeries, RiskAssessment } from '../api/types'

/** Display freshness only; this is not a hydrological threshold. */
const MAX_FRESH_MS = 60 * 60 * 1000

export function floodDecisionDay(days: RiskAssessment[], today: string) {
  const upcoming = days
    .filter((day) => day.date >= today)
    .sort((first, second) => first.date.localeCompare(second.date))
  return upcoming.find((day) => day.level === 'HIGH' || day.level === 'MEDIUM')
    ?? days.find((day) => day.date === today)
    ?? null
}

export function inputFreshness(series: ForecastSeries | null, usableOnDay: boolean, now: number): DataStatus | 'STALE' {
  if (!series) return 'UNAVAILABLE'
  if (series.status === 'SAMPLE') return 'SAMPLE'
  if (series.status === 'UNAVAILABLE' || !usableOnDay) return 'UNAVAILABLE'
  const fetched = Date.parse(series.fetchedAt)
  if (!Number.isFinite(fetched) || now - fetched > MAX_FRESH_MS) return 'STALE'
  return series.status
}

export const forecastDrill = {
  date: '2027-07-15',
  area: 'E-11, Islamabad',
  latitude: '33.7000',
  longitude: '72.9800',
  baselineM3s: 20,
  peakM3s: 48,
  practiceThresholdM3s: 40,
} as const
