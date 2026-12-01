import { describe, expect, it } from 'vitest'
import type { RiskAssessment, RiskLevel } from '../api/types'
import { summariseWeek, worstStatus } from './riskSummary'

const TODAY = '2026-12-01'

function week(...levels: (RiskLevel | null)[]): RiskAssessment[] {
  return levels.map((level, index) => ({
    areaId: 'g-11', date: `2026-12-0${index + 1}`, level, discharge: null, baseline: null, ratio: null,
    rainMm: null, reason: '', dataStatus: 'LIVE', disclaimer: '',
  }))
}

describe('summariseWeek', () => {
  it('says calm only when today and every later day are low', () => {
    expect(summariseWeek(week('LOW', 'LOW', 'LOW'), TODAY).key).toBe('calm')
  })

  it('warns about the first later day with the highest level', () => {
    const summary = summariseWeek(week('LOW', 'MEDIUM', 'LOW', 'HIGH', 'HIGH'), TODAY)
    expect(summary.key).toBe('highLater')
    expect(summary.peakDay?.date).toBe('2026-12-04')
  })

  it('mentions a medium day ahead when today is low', () => {
    expect(summariseWeek(week('LOW', 'LOW', 'MEDIUM'), TODAY).key).toBe('mediumLater')
  })

  it('puts today first when today is already high', () => {
    expect(summariseWeek(week('HIGH', 'LOW'), TODAY).key).toBe('highToday')
  })

  it('adds a later high day to a medium today', () => {
    expect(summariseWeek(week('MEDIUM', 'HIGH'), TODAY).key).toBe('mediumTodayHighLater')
    expect(summariseWeek(week('MEDIUM', 'MEDIUM'), TODAY).key).toBe('mediumToday')
  })

  it('never calls unknown days calm', () => {
    expect(summariseWeek(week(null, 'LOW'), TODAY).key).toBe('unknownToday')
    expect(summariseWeek(week(null, null), TODAY).key).toBe('unknown')
    expect(summariseWeek([], TODAY).key).toBe('unknown')
  })
})

describe('worstStatus', () => {
  it('reports the least trustworthy source', () => {
    expect(worstStatus(['LIVE', 'CACHED'])).toBe('CACHED')
    expect(worstStatus(['LIVE', 'SAMPLE', 'CACHED'])).toBe('SAMPLE')
    expect(worstStatus([])).toBeNull()
  })
})
