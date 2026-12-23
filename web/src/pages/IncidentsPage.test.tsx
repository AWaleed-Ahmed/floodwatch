import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, api } from '../api/client'
import { endSession, startSession } from '../api/session'
import type { Area, Incident } from '../api/types'
import { reloadAreas } from '../hooks/useSelectedArea'
import { IncidentsPage } from './IncidentsPage'

const AREAS: Area[] = [
  { id: 'i-9', name: 'I-9', latitude: 33.6575, longitude: 73.0556, riverName: 'Nullah Lai' },
  { id: 'town-i', name: 'Town I', latitude: 34.01, longitude: 71.58, riverName: 'Kabul River', city: 'Peshawar' },
]

const CREATED_INCIDENT: Incident = {
  id: 'inc-new',
  title: 'Blocked road near Sector I-9',
  type: 'FLOODED_ROAD',
  latitude: 33.66,
  longitude: 73.05,
  description: 'Water knee-deep on service road.',
  status: 'OPEN',
  assignedTeamId: null,
  createdBy: 'responder1',
  createdAt: '2026-12-09T12:00:00Z',
  updatedAt: '2026-12-09T12:00:00Z',
  version: 1,
  history: [
    {
      from: null,
      to: 'OPEN',
      teamId: null,
      changedBy: 'responder1',
      changedAt: '2026-12-09T12:00:00Z',
    },
  ],
  helpRequest: null,
}

describe('IncidentsPage', () => {
  beforeEach(() => {
    startSession({
      token: 'tok-responder1',
      expiresAt: '2099-01-01T00:00:00Z',
      username: 'responder1',
      displayName: 'Responder One',
      role: 'RESPONDER',
    })
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    vi.spyOn(api, 'incidents').mockResolvedValue([])
    vi.spyOn(api, 'teams').mockResolvedValue([])
    void reloadAreas()
  })

  afterEach(() => {
    endSession('logout')
    vi.restoreAllMocks()
  })

  it('opens Report incident in a modal popup, closes via Escape/Close, and submits to add the incident', async () => {
    const reportIncident = vi.spyOn(api, 'reportIncident').mockResolvedValue(CREATED_INCIDENT)

    render(
      <MemoryRouter>
        <IncidentsPage />
      </MemoryRouter>,
    )

    const openButton = await screen.findByRole('button', { name: 'Report an incident' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByLabelText('Incident title')).toBeNull()

    // Open and close via Escape.
    fireEvent.click(openButton)
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Report an incident' })).toBeTruthy()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()

    // Reopen and close via Close button.
    fireEvent.click(openButton)
    const dialogAgain = screen.getByRole('dialog')
    fireEvent.click(within(dialogAgain).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()

    // Reopen, fill fields using City & Area (no manual lat/lon inputs), and submit.
    fireEvent.click(openButton)
    const activeDialog = screen.getByRole('dialog')
    expect(within(activeDialog).queryByLabelText('Latitude')).toBeNull()
    expect(within(activeDialog).queryByLabelText('Longitude')).toBeNull()
    fireEvent.change(within(activeDialog).getByLabelText('Incident title'), { target: { value: 'Blocked road near Sector I-9' } })
    fireEvent.click(within(activeDialog).getByRole('combobox', { name: 'Incident type' }))
    fireEvent.click(within(activeDialog).getByRole('option', { name: 'Flooded road' }))
    fireEvent.click(within(activeDialog).getByRole('combobox', { name: 'City' }))
    fireEvent.click(within(activeDialog).getByRole('option', { name: /Peshawar/ }))
    fireEvent.change(within(activeDialog).getByLabelText('Description (optional)'), { target: { value: 'Water knee-deep on service road.' } })
    fireEvent.click(within(activeDialog).getByRole('button', { name: 'Submit report' }))

    await waitFor(() => {
      expect(reportIncident).toHaveBeenCalledWith({
        title: 'Blocked road near Sector I-9',
        latitude: 34.01,
        longitude: 71.58,
        type: 'FLOODED_ROAD',
        description: 'Water knee-deep on service road.',
      })
    })
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
    expect(await screen.findByRole('heading', { name: 'Blocked road near Sector I-9' })).toBeTruthy()
    expect(screen.getByText('Islamabad')).toBeTruthy()
    expect(screen.getByText('I-9')).toBeTruthy()
  })

  it('keeps the popup open and displays validation errors inside the dialog', async () => {
    vi.spyOn(api, 'reportIncident').mockRejectedValue(new ApiError(400, 'invalid'))

    render(
      <MemoryRouter>
        <IncidentsPage />
      </MemoryRouter>,
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Report an incident' }))
    const dialog = screen.getByRole('dialog')

    fireEvent.change(within(dialog).getByLabelText('Incident title'), { target: { value: 'Blocked road near Sector I-9' } })
    fireEvent.click(within(dialog).getByRole('combobox', { name: 'Incident type' }))
    fireEvent.click(within(dialog).getByRole('option', { name: 'Flooded road' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit report' }))

    expect(await within(dialog).findByRole('alert')).toBeTruthy()
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('hides the actions on another team’s case but keeps them on the responder’s own', async () => {
    startSession({ token: 'tok-team', expiresAt: '2099-01-01T00:00:00Z', username: 'responder1', displayName: 'Responder One', role: 'RESPONDER', teamId: 'team-01' })
    vi.mocked(api.incidents).mockResolvedValue([
      { ...CREATED_INCIDENT, id: 'inc-mine', title: 'Own case', status: 'ASSIGNED', assignedTeamId: 'team-01' },
      { ...CREATED_INCIDENT, id: 'inc-other', title: 'Other case', status: 'ASSIGNED', assignedTeamId: 'team-02' },
    ])
    render(<MemoryRouter><IncidentsPage /></MemoryRouter>)
    const own = (await screen.findByRole('heading', { name: 'Own case' })).closest('li')!
    const other = screen.getByRole('heading', { name: 'Other case' }).closest('li')!
    expect(within(own).getByText('Resolve incident')).toBeTruthy()
    expect(within(other).queryByText('Resolve incident')).toBeNull()
    expect(within(other).getByText(/Another team is handling this case/)).toBeTruthy()
  })

  it('picks up a new case by itself, without the refresh button', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      render(<MemoryRouter><IncidentsPage /></MemoryRouter>)
      expect(await screen.findByText('No incidents match this filter.')).toBeTruthy()
      vi.mocked(api.incidents).mockResolvedValue([CREATED_INCIDENT])
      await vi.advanceTimersByTimeAsync(20_000)
      expect(await screen.findByRole('heading', { name: CREATED_INCIDENT.title })).toBeTruthy()
    } finally {
      vi.useRealTimers()
    }
  })
})
