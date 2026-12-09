import { useEffect } from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import type { Area, RiskAssessment } from '../api/types'
import { resetSelectedArea, useSelectedArea } from '../hooks/useSelectedArea'
import { resetLocation } from '../lib/location'
import { RiskPage } from './RiskPage'

const AREAS: Area[] = [
  { id: 'i-9', name: 'I-9', latitude: 33.6575, longitude: 73.0556, riverName: 'Nullah Lai' },
  { id: 'f-10', name: 'F-10', latitude: 33.6941, longitude: 73.0123, riverName: 'Nullah Lai' },
]

const todayPkt = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

function makeWeek(todayStr: string, areaId = 'i-9'): RiskAssessment[] {
  const base = new Date(todayStr + 'T00:00:00Z')
  const iso = (offset: number) => {
    const d = new Date(base)
    d.setUTCDate(d.getUTCDate() + offset)
    return d.toISOString().slice(0, 10)
  }
  return [
    {
      areaId,
      date: iso(0),
      level: 'LOW',
      discharge: 1.06,
      baseline: 3.79,
      ratio: 0.28,
      rainMm: 4.5,
      reason: 'River flow is 0.3x the normal monsoon level, below the warning levels.',
      dataStatus: 'LIVE',
      disclaimer: 'Educational prototype.',
    },
    {
      areaId,
      date: iso(1),
      level: 'LOW',
      discharge: 1.2,
      baseline: 3.79,
      ratio: 0.32,
      rainMm: 1.0,
      reason: 'Normal conditions.',
      dataStatus: 'LIVE',
      disclaimer: 'Educational prototype.',
    },
    {
      areaId,
      date: iso(2),
      level: 'MEDIUM',
      discharge: 5.3,
      baseline: 3.79,
      ratio: 1.4,
      rainMm: 54.2,
      reason: 'River flow is 1.4x the normal monsoon level.',
      dataStatus: 'LIVE',
      disclaimer: 'Educational prototype.',
    },
    {
      areaId,
      date: iso(3),
      level: 'HIGH',
      discharge: 8.34,
      baseline: 3.79,
      ratio: 2.2,
      rainMm: 62.0,
      reason: 'River flow is 2.2x the normal monsoon level.',
      dataStatus: 'LIVE',
      disclaimer: 'Educational prototype.',
    },
    {
      areaId,
      date: iso(4),
      level: 'LOW',
      discharge: 2.1,
      baseline: 3.79,
      ratio: 0.55,
      rainMm: 12.0,
      reason: 'Moderate rain expected.',
      dataStatus: 'LIVE',
      disclaimer: 'Educational prototype.',
    },
    {
      areaId,
      date: iso(5),
      level: 'LOW',
      discharge: 1.8,
      baseline: 3.79,
      ratio: 0.47,
      rainMm: 0,
      reason: 'Normal conditions.',
      dataStatus: 'LIVE',
      disclaimer: 'Educational prototype.',
    },
    {
      areaId,
      date: iso(6),
      level: 'LOW',
      discharge: 1.5,
      baseline: 3.79,
      ratio: 0.4,
      rainMm: 0,
      reason: 'Normal conditions.',
      dataStatus: 'LIVE',
      disclaimer: 'Educational prototype.',
    },
  ]
}

function LocationSpy({ onChange }: { onChange: (search: string) => void }) {
  const { search } = useLocation()
  useEffect(() => {
    onChange(search)
  }, [search, onChange])
  return null
}

function HeaderAreaSwitcher({ targetAreaId }: { targetAreaId: string }) {
  const { setAreaId } = useSelectedArea()
  return (
    <button type="button" onClick={() => setAreaId(targetAreaId)}>
      Switch header area
    </button>
  )
}

describe('RiskPage', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSelectedArea()
    resetLocation()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders hero, 7-day peak summary, 7-day strip, metrics, rules, disclaimer, and links', async () => {
    const today = todayPkt()
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    vi.spyOn(api, 'riskWeek').mockResolvedValue(makeWeek(today, 'i-9'))

    render(
      <MemoryRouter initialEntries={['/risk']}>
        <RiskPage />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { level: 1, name: 'Flood Risk Assessment' })).toBeTruthy()
    expect(screen.getByText(/I-9, Islamabad/)).toBeTruthy()
    expect(screen.getByText(/Nearest River\/Stream:/)).toBeTruthy()
    expect(screen.getByText(/Nullah Lai/)).toBeTruthy()
    expect(screen.getByText('Low Risk')).toBeTruthy()
    expect(screen.getByText('7-day peak')).toBeTruthy()

    const weekList = screen.getByRole('list', { name: 'Seven-day risk forecast' })
    const weekButtons = within(weekList).getAllByRole('button')
    expect(weekButtons).toHaveLength(7)
    expect(within(weekButtons[0]).getByText(/Modeled river flow:/)).toBeTruthy()
    expect(within(weekButtons[0]).getByText('1.06 m³/s')).toBeTruthy()

    const detail = document.getElementById('risk-detail')!
    expect(detail).toBeTruthy()
    expect(within(detail).getByRole('heading', { level: 2 })).toBeTruthy()
    expect(within(detail).getByRole('heading', { level: 3, name: 'Flood Risk Meter' })).toBeTruthy()
    expect(within(detail).getByRole('heading', { level: 3, name: 'Rainfall' })).toBeTruthy()
    expect(within(detail).getByRole('heading', { level: 3, name: 'River Flow vs. Normal' })).toBeTruthy()
    expect(within(detail).getByText('Low', { selector: '.fw-risk-pill' })).toBeTruthy()
    expect(within(detail).getByText('River flow is 0.3x the normal monsoon level, below the warning levels.')).toBeTruthy()
    expect(within(detail).getByText('Light rain')).toBeTruthy()
    expect(within(detail).getByText('4.5')).toBeTruthy()
    expect(within(detail).getByText('Medium threshold: 50 mm')).toBeTruthy()
    expect(within(detail).getByText('Below typical')).toBeTruthy()
    expect(within(detail).getByText('Modeled river flow')).toBeTruthy()
    expect(within(detail).getByText('1.06')).toBeTruthy()
    expect(within(detail).getByText('Typical monsoon flow')).toBeTruthy()
    expect(within(detail).getByText('3.79')).toBeTruthy()
    expect(within(detail).getByText('Compared with typical flow')).toBeTruthy()
    expect(within(detail).getByText('0.28')).toBeTruthy()
    expect(within(detail).getByText('Medium > 1.3× · High > 2.0×')).toBeTruthy()

    expect(screen.getByRole('heading', { level: 2, name: 'How risk levels work' })).toBeTruthy()
    expect(screen.getByText(/Modeled forecasts for learning only/)).toBeTruthy()
    expect(screen.getByRole('link', { name: /Open official PMD flood bulletins/i }).getAttribute('href')).toBe('https://ffd.pmd.gov.pk/')
    expect(screen.getByRole('link', { name: /Follow area/i }).getAttribute('href')).toBe('/alerts?area=i-9')
    expect(screen.getByRole('link', { name: /Find shelters/i }).getAttribute('href')).toBe('/shelters')
    expect(screen.getByRole('link', { name: /Flood safety steps/i }).getAttribute('href')).toBe('/safety')
    expect(screen.getByRole('link', { name: /View dashboard/i }).getAttribute('href')).toBe('/dashboard?area=i-9')
  })

  it('updates detail card and URL date when clicking another day, and returns via Back to today', async () => {
    const today = todayPkt()
    const days = makeWeek(today, 'i-9')
    const searches: string[] = []
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    vi.spyOn(api, 'riskWeek').mockResolvedValue(days)

    render(
      <MemoryRouter initialEntries={['/risk']}>
        <LocationSpy onChange={(s) => searches.push(s)} />
        <RiskPage />
      </MemoryRouter>,
    )

    const weekList = await screen.findByRole('list', { name: 'Seven-day risk forecast' })
    const buttons = within(weekList).getAllByRole('button')

    fireEvent.click(buttons[3])

    const detail = document.getElementById('risk-detail')!
    expect(within(detail).getByText('High', { selector: '.fw-risk-pill' })).toBeTruthy()
    expect(within(detail).getByText('Critical (> 2.0×)')).toBeTruthy()
    expect(within(detail).getByText('River flow is 2.2x the normal monsoon level.')).toBeTruthy()
    expect(within(detail).getByText('8.34')).toBeTruthy()
    expect(within(detail).getByText('2.2')).toBeTruthy()
    expect(searches[searches.length - 1]).toContain(`date=${days[3].date}`)

    const backBtn = screen.getByRole('button', { name: 'Back to today' })
    fireEvent.click(backBtn)

    expect(screen.queryByRole('button', { name: 'Back to today' })).toBeNull()
    expect(within(detail).getByText('River flow is 0.3x the normal monsoon level, below the warning levels.')).toBeTruthy()
    expect(searches[searches.length - 1]).toContain(`date=${today}`)
  })

  it('deep-links to ?area= and ?date=, then allows header area changes without snapping back', async () => {
    const today = todayPkt()
    const f10Week = makeWeek(today, 'f-10')
    const i9Week = makeWeek(today, 'i-9')
    i9Week[0].reason = 'I-9 specific normal river flow.'

    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    const riskSpy = vi.spyOn(api, 'riskWeek').mockImplementation(async (id) => (id === 'f-10' ? f10Week : i9Week))

    render(
      <MemoryRouter initialEntries={[`/risk?area=f-10&date=${f10Week[2].date}`]}>
        <HeaderAreaSwitcher targetAreaId="i-9" />
        <RiskPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/F-10, Islamabad/)).toBeTruthy()
    expect(screen.getByText('River flow is 1.4x the normal monsoon level.')).toBeTruthy()
    expect(riskSpy).toHaveBeenCalledWith('f-10')
    expect(riskSpy).not.toHaveBeenCalledWith('i-9')

    fireEvent.click(screen.getByRole('button', { name: 'Switch header area' }))

    expect(await screen.findByText(/I-9, Islamabad/)).toBeTruthy()
    expect(riskSpy).toHaveBeenCalledWith('i-9')
  })

  it('hides river metrics and shows rainfall-only notice and susceptibility context for unverified areas', async () => {
    const today = todayPkt()
    const expArea: Area = {
      id: 'exp-1',
      name: 'Charsadda',
      city: 'Charsadda',
      latitude: 34.145,
      longitude: 71.73,
      riverName: 'Kabul River',
      experimental: true,
      riverFlowVerified: false,
      highSusceptibilitySharePct: 14.5,
    }
    const expDays = makeWeek(today, 'exp-1').map((d) => ({
      ...d,
      discharge: null,
      baseline: null,
      ratio: null,
      rainMm: 18.5,
      reason: 'Rainfall of 18.5 mm is below 50 mm.',
    }))

    vi.spyOn(api, 'areas').mockResolvedValue([expArea])
    vi.spyOn(api, 'riskWeek').mockResolvedValue(expDays)

    render(
      <MemoryRouter initialEntries={['/risk']}>
        <RiskPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/River-flow data is excluded for this area until local GloFAS mapping is verified/)).toBeTruthy()
    expect(screen.getByText(/Long-term flood susceptibility hotspots: 14.5%/)).toBeTruthy()
    const detail = document.getElementById('risk-detail')!
    expect(within(detail).queryByRole('heading', { level: 3, name: 'River Flow vs. Normal' })).toBeNull()
    expect(within(detail).queryByText(/Modeled river flow/)).toBeNull()
    expect(within(detail).queryByText('Typical monsoon flow')).toBeNull()
    expect(within(detail).queryByText('Compared with typical flow')).toBeNull()
    expect(within(detail).getByText('18.5')).toBeTruthy()
    const weekList = screen.getByRole('list', { name: 'Seven-day risk forecast' })
    const firstDayBtn = within(weekList).getAllByRole('button')[0]
    expect(within(firstDayBtn).queryByText(/Modeled river flow/)).toBeNull()
    expect(within(firstDayBtn).getByText(/Rainfall:/)).toBeTruthy()
    expect(within(firstDayBtn).getByText('18.5 mm')).toBeTruthy()
  })

  it('handles unknown risk level, CACHED, and SAMPLE statuses without guessing', async () => {
    const today = todayPkt()
    const days = makeWeek(today, 'i-9')
    days[0] = {
      ...days[0],
      level: null,
      discharge: null,
      baseline: null,
      ratio: null,
      rainMm: null,
      dataStatus: 'SAMPLE',
      reason: 'Live river data is unavailable.',
    }
    days[1] = {
      ...days[1],
      level: 'MEDIUM',
      dataStatus: 'CACHED',
      reason: 'River flow is 1.4x the normal monsoon level.',
    }

    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    vi.spyOn(api, 'riskWeek').mockResolvedValue(days)

    render(
      <MemoryRouter initialEntries={['/risk']}>
        <RiskPage />
      </MemoryRouter>,
    )

    const detail = await waitFor(() => {
      const el = document.getElementById('risk-detail')
      expect(el).toBeTruthy()
      return el!
    })

    expect(within(detail).getByText('Unknown')).toBeTruthy()
    expect(within(detail).getByText(/Reliable river flow is unavailable for this day/)).toBeTruthy()
    expect(within(detail).getByText(/Sample values are excluded from the assessment/)).toBeTruthy()
    expect(within(detail).getAllByText('Unavailable').length).toBeGreaterThanOrEqual(1)

    const weekList = screen.getByRole('list', { name: 'Seven-day risk forecast' })
    fireEvent.click(within(weekList).getAllByRole('button')[1])

    expect(within(detail).getByText('Medium', { selector: '.fw-risk-pill' })).toBeTruthy()
    expect(within(detail).getByText('River flow is 1.4x the normal monsoon level.')).toBeTruthy()
  })

  it('shows error banner and retries when riskWeek fails', async () => {
    const today = todayPkt()
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    const riskSpy = vi
      .spyOn(api, 'riskWeek')
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce(makeWeek(today, 'i-9'))

    render(
      <MemoryRouter initialEntries={['/risk']}>
        <RiskPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/Could not load the risk forecast/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

    await waitFor(() => {
      expect(riskSpy).toHaveBeenCalledTimes(2)
      expect(screen.getByText('Low Risk')).toBeTruthy()
    })
  })
})
