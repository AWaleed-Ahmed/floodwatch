import type { DataStatus, RiskAssessment, RiskLevel } from '../api/types'

const ORDER: Record<RiskLevel, number> = { LOW: 0, MEDIUM: 1, HIGH: 2 }
const STATUS_ORDER: Record<DataStatus, number> = { LIVE: 0, CACHED: 1, SAMPLE: 2, UNAVAILABLE: 3 }

export type SummaryKey =
  | 'calm' | 'mediumToday' | 'highToday' | 'mediumTodayHighLater'
  | 'mediumLater' | 'highLater' | 'unknownToday' | 'unknown'

export interface RiskSummary {
  /** Text key under home.summary: one headline and one action sentence. */
  key: SummaryKey
  /** Today's level, null when it could not be assessed. */
  today: RiskLevel | null
  /** The first later day with the week's highest level, when that is above today. */
  peakDay: RiskAssessment | null
}

/**
 * Turns the seven-day forecast into one plain answer: how risky today is and, if a later day is worse, which
 * day to prepare for. Unknown days never count as "calm".
 */
export function summariseWeek(days: RiskAssessment[], today: string): RiskSummary {
  const now = days.find((day) => day.date === today) ?? null
  const later = days.filter((day) => day.date > today && day.level !== null)
  const peak = later.reduce<RiskAssessment | null>(
    (best, day) => (!best || ORDER[day.level!] > ORDER[best.level!] ? day : best), null)
  const level = now?.level ?? null
  const worse = peak && (level === null || ORDER[peak.level!] > ORDER[level]) && peak.level !== 'LOW' ? peak : null

  if (level === 'HIGH') return { key: 'highToday', today: level, peakDay: null }
  if (level === 'MEDIUM') return worse ? { key: 'mediumTodayHighLater', today: level, peakDay: worse } : { key: 'mediumToday', today: level, peakDay: null }
  if (worse) return { key: worse.level === 'HIGH' ? 'highLater' : 'mediumLater', today: level, peakDay: worse }
  if (level === 'LOW') return { key: 'calm', today: level, peakDay: null }
  return { key: later.length ? 'unknownToday' : 'unknown', today: null, peakDay: null }
}

/** The least trustworthy status among the inputs, so one saved or sample source is never hidden. */
export function worstStatus(statuses: DataStatus[]): DataStatus | null {
  return statuses.reduce<DataStatus | null>((worst, status) => (!worst || STATUS_ORDER[status] > STATUS_ORDER[worst] ? status : worst), null)
}
