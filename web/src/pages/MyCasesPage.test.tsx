import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, api } from '../api/client'
import { endSession, startSession, type Role } from '../api/session'
import type { Incident, ResponseProgress } from '../api/types'
import { useTeamCases } from '../hooks/useTeamCases'
import { MyCasesPage } from './MyCasesPage'

vi.mock('react-leaflet', () => ({
  MapContainer: ({ center, children }: { center: number[]; children: React.ReactNode }) => <div data-testid="map" data-center={center.join()}>{children}</div>,
  TileLayer: () => null,
  CircleMarker: () => null,
  Tooltip: () => null,
}))

function makeCase(id: string, version = 2, progress: ResponseProgress | null = null): Incident {
  return {
    id, title: 'Help request ' + id, type: 'RESCUE_NEEDED', latitude: 33.69, longitude: 72.97, description: 'Water in the ground floor',
    status: 'ASSIGNED', assignedTeamId: 'team-01', createdBy: 'user-1', createdAt: '2026-12-23T06:00:00Z', updatedAt: '2026-12-23T06:05:00Z', version,
    helpRequest: { people: 4, need: 'RESCUE', phone: '0300 1234567' },
    history: [{ from: 'ASSIGNED', to: 'ASSIGNED', teamId: null, changedBy: 'user-2', changedAt: '2026-12-23T06:05:00Z', progress }],
  }
}

function Screen() {
  return <MemoryRouter><MyCasesPage team={useTeamCases()} /></MemoryRouter>
}

function signIn(role: Role = 'RESPONDER', teamId: string | null = 'team-01') {
  startSession({ token: 'tok-' + role + teamId, expiresAt: '2099-01-01T00:00:00Z', username: 'usman', displayName: 'Usman', role, teamId })
}

describe('MyCasesPage', () => {
  beforeEach(() => {
    signIn()
    vi.spyOn(api, 'areas').mockResolvedValue([])
    vi.spyOn(api, 'supplies').mockResolvedValue([])
    vi.spyOn(api, 'allocations').mockResolvedValue([])
  })

  afterEach(() => {
    vi.useRealTimers()
    endSession('logout')
    vi.restoreAllMocks()
  })

  it('shows where to go and who to help, and reports each step before resolving', async () => {
    vi.spyOn(api, 'myTeamIncidents').mockResolvedValue([makeCase('a')])
    const report = vi.spyOn(api, 'reportProgress')
      .mockResolvedValueOnce(makeCase('a', 3, 'ON_THE_WAY')).mockResolvedValueOnce(makeCase('a', 4, 'ARRIVED'))
    const change = vi.spyOn(api, 'changeIncident').mockResolvedValue({ ...makeCase('a', 5), status: 'RESOLVED' })
    render(<Screen />)

    expect(await screen.findByRole('heading', { name: 'Help request a' })).toBeTruthy()
    expect(screen.getByTestId('map').dataset.center).toBe('33.69,72.97')
    expect(screen.getByText('4 people')).toBeTruthy()
    expect(screen.getByRole('link', { name: '0300 1234567' }).getAttribute('href')).toBe('tel:03001234567')

    fireEvent.click(screen.getByRole('button', { name: 'On my way' }))
    await waitFor(() => expect(report).toHaveBeenCalledWith('a', 2, 'ON_THE_WAY'))
    expect(await screen.findByText('Reported: you are on the way.')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'On my way' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Arrived' }))
    await waitFor(() => expect(report).toHaveBeenCalledWith('a', 3, 'ARRIVED'))
    expect(await screen.findByText('Reported: you have arrived.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Resolved' }))
    expect(change).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm resolution' }))
    await waitFor(() => expect(change).toHaveBeenCalledWith('a', 4, 'RESOLVED'))
    expect(await screen.findByText('No active cases')).toBeTruthy()
  })

  it('announces a case that arrives while the screen is open and opens it on request', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const load = vi.spyOn(api, 'myTeamIncidents').mockResolvedValue([makeCase('a')])
    render(<Screen />)
    await screen.findByRole('heading', { name: 'Help request a' })
    expect(screen.queryByText('Your team has a new case.')).toBeNull()
    load.mockResolvedValue([makeCase('b'), makeCase('a')])
    await vi.advanceTimersByTimeAsync(15_000)
    expect(await screen.findByText('Your team has a new case.')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Help request a' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Show it' }))
    expect(screen.getByRole('heading', { name: 'Help request b' })).toBeTruthy()
    expect(screen.queryByText('Your team has a new case.')).toBeNull()
  })

  it('reloads and says so when the case changed first', async () => {
    const load = vi.spyOn(api, 'myTeamIncidents').mockResolvedValue([makeCase('a')])
    vi.spyOn(api, 'reportProgress').mockRejectedValue(new ApiError(409, 'stale'))
    render(<Screen />)
    fireEvent.click(await screen.findByRole('button', { name: 'On my way' }))
    expect(await screen.findByText(/This case changed before your update was saved/)).toBeTruthy()
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2))
  })

  it('explains an empty screen to a responder without a team', async () => {
    endSession('logout')
    signIn('RESPONDER', null)
    vi.spyOn(api, 'myTeamIncidents').mockResolvedValue([])
    render(<Screen />)
    expect(await screen.findByText(/not in a response team yet/)).toBeTruthy()
  })

  it('never asks for team cases for another role', async () => {
    signIn('ADMIN', null)
    const load = vi.spyOn(api, 'myTeamIncidents').mockResolvedValue([])
    render(<Screen />)
    await Promise.resolve()
    expect(load).not.toHaveBeenCalled()
  })
})
