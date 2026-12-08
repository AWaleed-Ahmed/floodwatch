import type { RiskAssessment } from '../api/types'
import type { DashIconName } from '../components/DashIcon'

export type ChartMode = 'flow' | 'rain'

/** The icon for a risk level: a tick for low, a warning for medium or high, a question mark when unknown. */
export function levelIcon(level: string): DashIconName {
  if (level === 'LOW') return 'shieldCheck'
  if (level === 'MEDIUM' || level === 'HIGH') return 'alert'
  return 'question'
}

/** Flow when the area's river has a verified baseline and at least one day has a ratio; otherwise rain. */
export function chartMode(days: RiskAssessment[], riverVerified: boolean): ChartMode | null {
  if (riverVerified && days.some((day) => day.ratio != null)) return 'flow'
  if (days.some((day) => day.rainMm != null)) return 'rain'
  return null
}
