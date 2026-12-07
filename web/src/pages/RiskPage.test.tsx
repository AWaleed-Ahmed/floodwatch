import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import type { Area, RiskAssessment } from '../api/types'
import { resetSelectedArea } from '../hooks/useSelectedArea'
import { RiskPage } from './RiskPage'

const AREAS: Area[] = [
  { id: 'i-9', name: 'I-9', latitude: 33.6575, longitude: 73.0556, riverName: 'Nullah Lai', highSusceptibilitySharePct: 12.5 },
  { id: 'town-i', name: 'Town I', latitude: 34.01, longitude: 71.58, riverName: 'Unverified', city: 'Peshawar', experimental: true, riverFlowVerified: false },
]

function day(date: string, fields: Partial<RiskAssessment>): RiskAssessment {
  return {
    areaId: 'i-9', date, level: 'LOW', discharge: 1, baseline: 1, ratio: 1, rainMm: 0,
    reason: 'Normal conditions.', dataStatus: 'LIVE', disclaimer: 'Educational prototype.', ...fields,
  }
}

const WEEK = [
  day('2026-12-07', { level: 'HIGH', discharge: 2.2, baseline: 1, ratio: 2.2, reason: 'River flow is 2.2x the normal monsoon level.' }),
  day('2026-12-08', { level: 'MEDIUM', discharge: 1.5, baseline: 1, ratio: 1.5, rainMm: 12 }),
  day('2026-12-09', { level: 'LOW' }),
]

function renderAt(url: string) {
  return render(<MemoryRouter initialEntries={[url]}><RiskPage /></MemoryRouter>)
}

describe('RiskPage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.removeItem('floodwatch.areaId')
    resetSelectedArea()
  })

  it('explains the picked day in plain words and moves with the day tabs', async () => {
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    vi.spyOn(api, 'riskWeek').mockResolvedValue(WEEK)
    renderAt('/risk?area=i-9')

    expect(await screen.findByRole('heading', { name: 'High flood risk' })).toBeTruthy()
    expect(screen.getByRole('img', { name: 'How big is the stream?: Much higher than usual, About 2.2 times its usual size' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Why it’s High' })).toBeTruthy()
    const todo = within(screen.getByRole('region', { name: 'What to do now' }))
    expect(todo.getByText('Move away from nullahs, underpasses and low ground')).toBeTruthy()
    expect(todo.getByRole('link', { name: /Call 1122/ }).getAttribute('href')).toBe('tel:1122')

    const tabs = within(screen.getByRole('list', { name: 'Seven-day risk forecast' })).getAllByRole('button')
    expect(tabs).toHaveLength(3)
    fireEvent.click(tabs[1])
    expect(screen.getByRole('heading', { name: 'Medium flood risk' })).toBeTruthy()
    expect(tabs[1].getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText('Water is higher than usual. Flooding is possible, so be ready to act.')).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'What to do now' })).getByText('Check this page again later today')).toBeTruthy()

    // The raw numbers stay available, folded away.
    const numbers = screen.getByRole('region', { name: 'The numbers behind this' })
    expect(numbers.querySelector('details')?.open).toBe(false)
    expect(within(numbers).getByText('Modeled river flow')).toBeTruthy()

    expect(screen.getByRole('region', { name: 'How flood-prone this area is' })).toBeTruthy()
    expect(screen.getByText('12.5%')).toBeTruthy()
    expect(localStorage.getItem('floodwatch.areaId')).toBe('i-9')
  })

  it('judges an unverified river on rain alone', async () => {
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    vi.spyOn(api, 'riskWeek').mockResolvedValue([day('2026-12-07', { areaId: 'town-i', level: 'LOW', discharge: null, baseline: null, ratio: null, rainMm: 4 })])
    renderAt('/risk?area=town-i')

    expect(await screen.findByRole('img', { name: 'How much rain is coming?: A little rain, 4 mm expected' })).toBeTruthy()
    expect(screen.getByText('Not measured here, so we go by rain')).toBeTruthy()
    expect(screen.queryByText('Modeled river flow')).toBeNull()
  })
})
