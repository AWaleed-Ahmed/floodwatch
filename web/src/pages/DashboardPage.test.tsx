import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import type { Area, Dashboard, RiskAssessment } from '../api/types'
import { setHeaderWeather } from '../hooks/useHeaderWeather'
import { resetSelectedArea, useSelectedArea } from '../hooks/useSelectedArea'
import { resetLocation } from '../lib/location'
import { DashboardPage } from './DashboardPage'

const AREAS: Area[] = [
  { id: 'i-9', name: 'I-9', latitude: 33.6575, longitude: 73.0556, riverName: 'Nullah Lai' },
  { id: 'f-10', name: 'F-10', latitude: 33.6941, longitude: 73.0123, riverName: 'Nullah Lai' },
]

function makeWeek(todayStr: string): RiskAssessment[] {
  const base = new Date(todayStr + 'T00:00:00Z')
  const iso = (offset: number) => {
    const d = new Date(base)
    d.setUTCDate(d.getUTCDate() + offset)
    return d.toISOString().slice(0, 10)
  }
  return [
    {
      areaId: 'i-9',
      date: iso(0),
      level: 'LOW',
      discharge: 1.06,
      baseline: 3.79,
      ratio: 0.28,
      rainMm: 0,
      reason: 'River flow is 0.3x the normal monsoon level, below the warning levels.',
      dataStatus: 'LIVE',
      disclaimer: 'Educational prototype.',
    },
    {
      areaId: 'i-9',
      date: iso(1),
      level: 'LOW',
      discharge: 1.1,
      baseline: 3.79,
      ratio: 0.29,
      rainMm: 0,
      reason: 'Normal conditions.',
      dataStatus: 'LIVE',
      disclaimer: 'Educational prototype.',
    },
    {
      areaId: 'i-9',
      date: iso(2),
      level: 'LOW',
      discharge: 1.2,
      baseline: 3.79,
      ratio: 0.32,
      rainMm: 0,
      reason: 'Normal conditions.',
      dataStatus: 'LIVE',
      disclaimer: 'Educational prototype.',
    },
    {
      areaId: 'i-9',
      date: iso(3),
      level: 'LOW',
      discharge: 1.4,
      baseline: 3.79,
      ratio: 0.37,
      rainMm: 2.9,
      reason: 'Light rain expected.',
      dataStatus: 'LIVE',
      disclaimer: 'Educational prototype.',
    },
    {
      areaId: 'i-9',
      date: iso(4),
      level: 'LOW',
      discharge: 2.1,
      baseline: 3.79,
      ratio: 0.55,
      rainMm: 25.8,
      reason: 'Moderate rain expected.',
      dataStatus: 'LIVE',
      disclaimer: 'Educational prototype.',
    },
    {
      areaId: 'i-9',
      date: iso(5),
      level: 'MEDIUM',
      discharge: 5.3,
      baseline: 3.79,
      ratio: 1.4,
      rainMm: 0,
      reason: 'River flow is above 1.3x the normal monsoon level.',
      dataStatus: 'LIVE',
      disclaimer: 'Educational prototype.',
    },
    {
      areaId: 'i-9',
      date: iso(6),
      level: 'LOW',
      discharge: 2.0,
      baseline: 3.79,
      ratio: 0.53,
      rainMm: 0,
      reason: 'Returning to normal.',
      dataStatus: 'LIVE',
      disclaimer: 'Educational prototype.',
    },
  ]
}

function makeDashboard(todayStr: string, status: 'LIVE' | 'SAMPLE' = 'LIVE'): Dashboard {
  return {
    area: AREAS[0],
    rain: {
      areaId: 'i-9',
      source: 'Open-Meteo Forecast API',
      unit: 'mm',
      fetchedAt: `${todayStr}T18:08:00Z`,
      status,
      points: [
        {
          time: new Date().toISOString(),
          value: 0,
          probability: 0,
          temperatureC: 24,
          weatherCode: 61,
        },
      ],
    },
    discharge: {
      areaId: 'i-9',
      source: 'Open-Meteo Flood API (GloFAS)',
      unit: 'm³/s',
      fetchedAt: `${todayStr}T18:08:00Z`,
      status,
      points: [{ time: `${todayStr}T00:00:00Z`, value: 1.06, probability: null }],
    },
    disclaimer: 'Modeled forecasts for learning only.',
  }
}

const todayPkt = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

describe('DashboardPage', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSelectedArea()
    resetLocation()
    setHeaderWeather(null)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders hero conditions, outlook summary, 7-day strip, area details, safety resources, and technical details', async () => {
    const today = todayPkt()
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    vi.spyOn(api, 'riskWeek').mockResolvedValue(makeWeek(today))
    vi.spyOn(api, 'dashboard').mockResolvedValue(makeDashboard(today))

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <DashboardPage />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { level: 1, name: 'I-9, Islamabad' })).toBeTruthy()
    expect(screen.getByText('Low Risk')).toBeTruthy()
    expect(screen.getByLabelText('Current Conditions')).toBeTruthy()
    expect(screen.getByText('24°C')).toBeTruthy()
    expect(screen.getByText('Light Rain')).toBeTruthy()

    expect(screen.getByText('Below normal')).toBeTruthy()
    const alertLinks = screen.getAllByRole('link', { name: /Get Alerts/i })
    expect(alertLinks).toHaveLength(2)
    alertLinks.forEach((link) => expect(link.getAttribute('href')).toBe('/alerts?area=i-9'))

    const weekList = within(screen.getByRole('region', { name: 'Next 7 days' })).getByRole('list')
    const weekButtons = within(weekList).getAllByRole('button')
    expect(weekButtons).toHaveLength(7)

    // Clicking the Medium risk day updates the conditions card and reveals Back to today
    fireEvent.click(weekButtons[5])
    expect(screen.getByRole('button', { name: 'Back to today' })).toBeTruthy()
    expect(screen.getByText('Above normal')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Back to today' }))
    expect(screen.queryByRole('button', { name: 'Back to today' })).toBeNull()

    // Area Details & Safety Resources links
    expect(screen.getByRole('link', { name: /View on Map/i }).getAttribute('href')).toBe('/shelters')
    expect(screen.getByRole('link', { name: /Find a shelter/i }).getAttribute('href')).toBe('/shelters')
    expect(screen.getAllByRole('link', { name: /Safety steps/i }).every((link) => link.getAttribute('href') === '/safety')).toBe(true)
    expect(screen.getByRole('link', { name: /Request help/i }).getAttribute('href')).toBe('/request-help')

    // River flow chart: one column per day, each a button that picks its day
    const flowCard = screen.getByRole('region', { name: 'River flow this week' })
    const columns = within(flowCard).getAllByRole('button', { pressed: false }).concat(within(flowCard).getAllByRole('button', { pressed: true }))
    expect(columns).toHaveLength(7)
    expect(within(flowCard).getByRole('button', { pressed: true }).getAttribute('aria-label')).toMatch(/^Today: .*×, Low risk$/)
    fireEvent.click(within(flowCard).getAllByRole('button')[5])
    expect(screen.getByRole('button', { name: 'Back to today' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Back to today' }))

    // The rest of the technical detail is folded away under "Sources and details"
    const details = flowCard.querySelector('details')!
    expect(details.open).toBe(false)
    fireEvent.click(screen.getByText('Sources and details'))
    expect(details.open).toBe(true)
    expect(screen.getByText('Nearest named river or stream')).toBeTruthy()
    expect(screen.getByText('Nullah Lai')).toBeTruthy()
    expect(screen.getByText('33.6575, 73.0556')).toBeTruthy()
    expect(screen.getByText('Open-Meteo Forecast API')).toBeTruthy()
  })

  it('shows an upcoming flood decision before weather, and opens a separate practice scenario', async () => {
    const today = todayPkt()
    const days = makeWeek(today)
    const forecasts = makeDashboard(today)
    forecasts.rain.fetchedAt = new Date().toISOString()
    forecasts.discharge.fetchedAt = new Date().toISOString()
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    vi.spyOn(api, 'riskWeek').mockResolvedValue(days)
    vi.spyOn(api, 'dashboard').mockResolvedValue(forecasts)
    render(<MemoryRouter><DashboardPage /></MemoryRouter>)

    const outlook = await screen.findByRole('region', { name: 'Flood outlook' })
    expect(await within(outlook).findByText('Elevated modeled flood risk')).toBeTruthy()
    expect(within(outlook).getByText(/Modeled flow: 5.3/)).toBeTruthy()
    expect(outlook.querySelector('time')?.dateTime).toBe(days[5].date)
    expect(within(outlook).getByRole('link', { name: 'Check PMD flood bulletins' }).getAttribute('href')).toBe('https://ffd.pmd.gov.pk/')
    const drillSummary = screen.getByText('Classroom drill: tomorrow’s river watch')
    const drill = drillSummary.closest('details')!
    expect(within(drill).queryByText(/fictional/)).toBeNull()
    drill.open = true
    fireEvent(drill, new Event('toggle', { bubbles: true }))
    expect(await within(drill).findByText(/fictional/)).toBeTruthy()
    expect(within(drill).getByRole('link', { name: 'Open the practice request form' }).getAttribute('href')).toBe('/request-help?practice=forecast')
  })

  it('keeps an old river forecast and sample rainfall from looking like a usable flood watch', async () => {
    const today = todayPkt()
    const forecast = makeDashboard(today, 'SAMPLE')
    forecast.discharge.status = 'CACHED'
    forecast.discharge.fetchedAt = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    vi.spyOn(api, 'riskWeek').mockResolvedValue(makeWeek(today))
    vi.spyOn(api, 'dashboard').mockResolvedValue(forecast)
    render(<MemoryRouter><DashboardPage /></MemoryRouter>)

    const outlook = await screen.findByRole('region', { name: 'Flood outlook' })
    expect(await within(outlook).findByText('Out of date')).toBeTruthy()
    expect(within(outlook).getByText('Sample only')).toBeTruthy()
    expect(within(outlook).getByText('River-flood risk is not established')).toBeTruthy()
    expect(within(outlook).queryByText('Elevated modeled flood risk')).toBeNull()
  })

  it('shows sample warning when forecast status is SAMPLE', async () => {
    const today = todayPkt()
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    vi.spyOn(api, 'riskWeek').mockResolvedValue(makeWeek(today))
    vi.spyOn(api, 'dashboard').mockResolvedValue(makeDashboard(today, 'SAMPLE'))

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <DashboardPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/shows sample data/i)).toBeTruthy()
  })

  it('does not show an experimental-area banner while retaining the general disclaimer', async () => {
    const today = todayPkt()
    const experimentalArea = { ...AREAS[0], experimental: true, highSusceptibilitySharePct: 12.2 }
    const days = makeWeek(today).map((day) => ({ ...day, discharge: null, baseline: null, ratio: null }))
    const dashboard = makeDashboard(today)
    dashboard.discharge = { ...dashboard.discharge, status: 'UNAVAILABLE', points: [] }
    vi.spyOn(api, 'areas').mockResolvedValue([experimentalArea])
    vi.spyOn(api, 'riskWeek').mockResolvedValue(days)
    vi.spyOn(api, 'dashboard').mockResolvedValue(dashboard)

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <DashboardPage />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { level: 1, name: 'I-9, Islamabad' })).toBeTruthy()
    expect(screen.queryByText(/Experimental area:/i)).toBeNull()
    expect(screen.getByText(/Modeled forecasts for learning only/)).toBeTruthy()
    expect(screen.getByText(/Long-term flood susceptibility hotspots: 12.2%/)).toBeTruthy()
    expect(screen.getByText(/0% mapped share does not mean the area is flood-safe/i)).toBeTruthy()
    expect(screen.getByText(/GloFAS river mapping is unverified; river-flow data is excluded/i)).toBeTruthy()
  })

  it('omits unknown risk, rain, and stream values while keeping available readings', async () => {
    const today = todayPkt()
    const days = makeWeek(today).map((day) => ({
      ...day,
      level: null,
      discharge: null,
      baseline: null,
      ratio: null,
      rainMm: null,
    }))
    const forecast = makeDashboard(today, 'SAMPLE')
    forecast.rain.points = [{
      time: `${today}T12:00:00+05:00`,
      value: null,
      probability: 14,
      temperatureC: null,
      weatherCode: 2,
    }]
    forecast.discharge.points = [{ time: `${today}T00:00:00+05:00`, value: null, probability: null }]
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    vi.spyOn(api, 'riskWeek').mockResolvedValue(days)
    vi.spyOn(api, 'dashboard').mockResolvedValue(forecast)

    const { container } = render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <DashboardPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/shows sample data/i)).toBeTruthy()
    expect(screen.getByText("We can't work out the flood risk right now")).toBeTruthy()
    expect(screen.queryByText('Unknown')).toBeNull()
    expect(screen.queryByText('Not known')).toBeNull()
    expect(container.querySelector('.fw-outlook-metrics')?.textContent).toContain('14%')
    expect(screen.queryByText('Rain today')).toBeNull()
    expect(screen.queryByText('Stream level')).toBeNull()
    expect(container.querySelector('.fw-status-circle')).toBeNull()
    expect(container.querySelectorAll('.fw-day-level')).toHaveLength(0)
    expect(container.querySelectorAll('.fw-day-rain')).toHaveLength(0)
    expect(screen.getByText('There are no readings for this week yet.')).toBeTruthy()
    expect(container.querySelector('.fw-chart')).toBeNull()
    fireEvent.click(screen.getByText('Sources and details'))
    expect(screen.queryByText('Unavailable')).toBeNull()
  })

  it('allows retrying when the risk forecast fails to load', async () => {
    const today = todayPkt()
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    const riskSpy = vi
      .spyOn(api, 'riskWeek')
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce(makeWeek(today))
    vi.spyOn(api, 'dashboard').mockResolvedValue(makeDashboard(today))

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <DashboardPage />
      </MemoryRouter>,
    )

    const retry = await screen.findByRole('button', { name: 'Try again' })
    fireEvent.click(retry)

    await waitFor(() => {
      expect(riskSpy).toHaveBeenCalledTimes(2)
      expect(screen.getByText('Low Risk')).toBeTruthy()
    })
  })
  it('consumes the linked area once and lets a later header location selection win', async () => {
    const today = todayPkt()
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    const riskWeek = vi.spyOn(api, 'riskWeek').mockResolvedValue(makeWeek(today))
    vi.spyOn(api, 'dashboard').mockResolvedValue(makeDashboard(today))
    function LocationControl() {
      const { setAreaId } = useSelectedArea()
      const location = useLocation()
      return <><button onClick={() => setAreaId('f-10')}>Change to F-10</button><output>{location.search || 'No area query'}</output></>
    }

    render(<MemoryRouter initialEntries={['/dashboard?area=i-9']} useTransitions={false}>
      <LocationControl /><DashboardPage />
    </MemoryRouter>)

    expect(await screen.findByRole('heading', { level: 1, name: 'I-9, Islamabad' })).toBeTruthy()
    await screen.findByText('No area query')
    fireEvent.click(screen.getByRole('button', { name: 'Change to F-10' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'F-10, Islamabad' })).toBeTruthy()
    expect(riskWeek).toHaveBeenCalledWith('f-10')
  })

  it('shows live rain without a river verdict when the modeled flow is unavailable', async () => {
    const today = todayPkt()
    const week = makeWeek(today).map((day) => ({
      ...day, discharge: null, baseline: null, ratio: null, rainMm: 4, level: 'LOW', dataStatus: 'UNAVAILABLE',
    } as const))
    const forecast = makeDashboard(today)
    forecast.discharge = { ...forecast.discharge, status: 'UNAVAILABLE', points: [] }
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    vi.spyOn(api, 'riskWeek').mockResolvedValue(week)
    vi.spyOn(api, 'dashboard').mockResolvedValue(forecast)

    render(<MemoryRouter initialEntries={['/dashboard']}><DashboardPage /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'Rainfall-only assessment' })).toBeTruthy()
    expect(await screen.findByText('Some forecast data is unavailable. Available readings can still be shown.')).toBeTruthy()
    expect(screen.queryByText(/shows sample data|No flood risk expected|Low Risk/i)).toBeNull()
    expect(screen.getByRole('region', { name: 'Rain this week' })).toBeTruthy()
  })

  it('does not describe unknown current river risk as low when a later day is elevated', async () => {
    const today = todayPkt()
    const days = makeWeek(today)
    days[0] = { ...days[0], level: 'LOW', discharge: null, baseline: null, ratio: null, rainMm: 4 }
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    vi.spyOn(api, 'riskWeek').mockResolvedValue(days)
    vi.spyOn(api, 'dashboard').mockResolvedValue(makeDashboard(today))

    render(<MemoryRouter initialEntries={['/dashboard']}><DashboardPage /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: /Today’s river risk is unknown; Medium risk on/ })).toBeTruthy()
    expect(screen.queryByText('Low Risk')).toBeNull()
  })

})
