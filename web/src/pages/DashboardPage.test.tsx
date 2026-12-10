import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import type { Area, Dashboard, RiskAssessment } from '../api/types'
import { setHeaderWeather } from '../hooks/useHeaderWeather'
import { resetSelectedArea } from '../hooks/useSelectedArea'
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

  it('renders hero conditions, outlook summary, 7-day strip, area details, and safety resources', async () => {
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
    expect(screen.getByText('Current Conditions')).toBeTruthy()
    expect(screen.getByText('24°C')).toBeTruthy()
    expect(screen.getByText('Light Rain')).toBeTruthy()

    expect(screen.getByText('Below normal')).toBeTruthy()
    const alertLinks = screen.getAllByRole('link', { name: /Get Alerts/i })
    expect(alertLinks).toHaveLength(1)
    expect(alertLinks[0].getAttribute('href')).toBe('/alerts?area=i-9')

    // Interactive preparedness checklist renders for mediumLater summary and toggles on click
    const checkboxes = screen.getAllByRole('checkbox')
    expect(checkboxes.length).toBeGreaterThanOrEqual(2)
    expect((checkboxes[0] as HTMLInputElement).checked).toBe(false)
    fireEvent.click(checkboxes[0])
    expect((checkboxes[0] as HTMLInputElement).checked).toBe(true)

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

    // Technical details card and dashboard disclaimer are omitted
    expect(screen.queryByText('Technical details')).toBeNull()
    expect(screen.getByText(/Modeled forecasts for learning only/)).toBeTruthy()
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
    expect(outlook.querySelector('time')?.textContent).toContain('Upcoming')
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

  it('labels the I-12 cached river and sample rain case as a limited outlook', async () => {
    const today = todayPkt()
    const area = { ...AREAS[0], id: 'i-12', name: 'I-12' }
    const forecast = makeDashboard(today, 'SAMPLE')
    forecast.area = area
    forecast.discharge = { ...forecast.discharge, areaId: area.id, status: 'CACHED', fetchedAt: new Date().toISOString() }
    const days = makeWeek(today).map((day) => ({ ...day, areaId: area.id }))
    days[1] = { ...days[1], level: 'HIGH', discharge: 15.22, baseline: 2.735, rainMm: null, dataStatus: 'CACHED' }
    vi.spyOn(api, 'areas').mockResolvedValue([area])
    vi.spyOn(api, 'riskWeek').mockResolvedValue(days)
    vi.spyOn(api, 'dashboard').mockResolvedValue(forecast)
    render(<MemoryRouter><DashboardPage /></MemoryRouter>)

    const outlook = await screen.findByRole('region', { name: 'Flood outlook' })
    expect(await within(outlook).findByText('Limited flood outlook')).toBeTruthy()
    expect(within(outlook).queryByText('Elevated modeled flood risk')).toBeNull()
    expect(within(outlook).getByText('Forecast sources').closest('details')?.open).toBe(false)
    expect(within(outlook).getByText('Saved forecast')).toBeTruthy()
    expect(within(outlook).getByText('Sample only')).toBeTruthy()
    expect(within(outlook).getByText(/Modeled flow: 15.22/)).toBeTruthy()
    expect(outlook.querySelector('time')?.dateTime).toBe(days[1].date)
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

  it('retains the class disclaimer and susceptibility context without an experimental-area banner', async () => {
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
    expect(screen.getByText(/Modeled river discharge is hidden for this area until local river channel mapping is verified/i)).toBeTruthy()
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

  it('renders 7-day rain probability and river discharge trend cards without hourly toggle', async () => {
    const today = todayPkt()
    const forecast = makeDashboard(today)
    forecast.rain.points = [
      { time: `${today}T06:00:00+05:00`, value: 2.5, probability: 45, temperatureC: 24, weatherCode: 61 },
      { time: `${today}T09:00:00+05:00`, value: 4.0, probability: 80, temperatureC: 23, weatherCode: 63 },
    ]
    forecast.discharge.points = [
      { time: `${today}T00:00:00Z`, value: 1.06, probability: null },
      { time: makeWeek(today)[1].date + 'T00:00:00Z', value: 1.45, probability: null },
    ]
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    vi.spyOn(api, 'riskWeek').mockResolvedValue(makeWeek(today))
    vi.spyOn(api, 'dashboard').mockResolvedValue(forecast)

    const { container } = render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <DashboardPage />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { level: 2, name: 'Rainfall & Probability' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: 'River Discharge' })).toBeTruthy()
    expect(container.querySelectorAll('.recharts-responsive-container')).toHaveLength(2)

    expect(screen.getByText('Rain probability (%)')).toBeTruthy()
    expect(screen.getByText('Rainfall (mm)')).toBeTruthy()
    expect(screen.getByText('Typical monsoon flow (3.79 m³/s)')).toBeTruthy()

    expect(screen.queryByRole('button', { name: 'Hourly' })).toBeNull()
    expect(screen.queryByRole('button', { name: '7 days' })).toBeNull()
    expect(screen.queryByText(/7-day total/i)).toBeNull()
    expect(screen.queryByText(/View values table/i)).toBeNull()
  })

  it('shows a clear warning and retry button when the trend feed fails to load', async () => {
    const today = todayPkt()
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    vi.spyOn(api, 'riskWeek').mockResolvedValue(makeWeek(today))
    const dashSpy = vi
      .spyOn(api, 'dashboard')
      .mockRejectedValueOnce(new Error('Forecast down'))
      .mockResolvedValueOnce(makeDashboard(today))

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <DashboardPage />
      </MemoryRouter>,
    )

    const warnings = await screen.findAllByText('Weather and river trend feeds could not be loaded right now.')
    expect(warnings.length).toBeGreaterThanOrEqual(1)

    fireEvent.click(within(warnings[0].closest('div')!).getByRole('button', { name: 'Try again' }))

    await waitFor(() => {
      expect(dashSpy).toHaveBeenCalledTimes(2)
      expect(screen.queryByText('Weather and river trend feeds could not be loaded right now.')).toBeNull()
    })
  })

  it('shows explicit per-feed warnings when river discharge is unavailable and omits cached notice text', async () => {
    const today = todayPkt()
    const forecast = makeDashboard(today)
    forecast.rain = { ...forecast.rain, status: 'CACHED' }
    forecast.discharge = { ...forecast.discharge, status: 'UNAVAILABLE', points: [] }
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    vi.spyOn(api, 'riskWeek').mockResolvedValue(makeWeek(today))
    vi.spyOn(api, 'dashboard').mockResolvedValue(forecast)

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <DashboardPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('The river discharge feed is currently unavailable for this area.')).toBeTruthy()
    expect(screen.getByText('Modeled river discharge readings are currently unavailable from the flood feed.')).toBeTruthy()
    expect(screen.queryByText(/Live feed did not respond/i)).toBeNull()
    expect(screen.queryByText(/older saved forecast/i)).toBeNull()
  })
})
