import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import { endSession, startSession } from '../api/session'
import { ReliefPage } from './ReliefPage'

describe('ReliefPage', () => {
  beforeEach(() => {
    startSession({
      token: 'tok-coord1',
      expiresAt: '2099-01-01T00:00:00Z',
      username: 'coordinator1',
      displayName: 'Coordinator One',
      role: 'COORDINATOR',
    })
    vi.spyOn(api, 'supplies').mockResolvedValue([])
    vi.spyOn(api, 'allocations').mockResolvedValue([])
    vi.spyOn(api, 'volunteers').mockResolvedValue([])
    vi.spyOn(api, 'incidents').mockResolvedValue([])
    vi.spyOn(api, 'teams').mockResolvedValue([])
  })

  afterEach(() => {
    endSession('logout')
    vi.restoreAllMocks()
  })

  it('opens Add supply and Add volunteer in modal popups and submits them', async () => {
    const addSupply = vi.spyOn(api, 'addSupply').mockResolvedValue({
      id: 'sup-1',
      item: 'Clean water',
      unit: 'liters',
      available: 500,
      allocated: 0,
      version: 1,
      updatedAt: '2026-12-09T12:00:00Z',
    })
    const addVolunteer = vi.spyOn(api, 'addVolunteer').mockResolvedValue({
      id: 'vol-1',
      name: 'Bilal Khan',
      phone: '03001234567',
      skills: ['First aid'],
      teamId: null,
      available: true,
    })

    render(
      <MemoryRouter>
        <ReliefPage />
      </MemoryRouter>,
    )

    const addSupplyBtn = await screen.findByRole('button', { name: 'Add supply' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByLabelText('Supply item')).toBeNull()

    await waitFor(() => {
      expect((addSupplyBtn as HTMLButtonElement).disabled).toBe(false)
    })
    fireEvent.click(addSupplyBtn)

    const supplyDialog = screen.getByRole('dialog')
    expect(within(supplyDialog).getByRole('heading', { name: 'Add supply' })).toBeTruthy()
    fireEvent.change(within(supplyDialog).getByLabelText('Supply item'), { target: { value: 'Clean water' } })
    fireEvent.change(within(supplyDialog).getByLabelText('Unit'), { target: { value: 'liters' } })
    fireEvent.change(within(supplyDialog).getByLabelText('Available'), { target: { value: '500' } })
    fireEvent.click(within(supplyDialog).getByRole('button', { name: 'Add supply' }))

    await waitFor(() => {
      expect(addSupply).toHaveBeenCalledWith({ item: 'Clean water', unit: 'liters', available: 500 })
    })
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    const addVolunteerBtn = screen.getByRole('button', { name: 'Add volunteer' })
    await waitFor(() => {
      expect((addVolunteerBtn as HTMLButtonElement).disabled).toBe(false)
    })
    fireEvent.click(addVolunteerBtn)

    const volunteerDialog = screen.getByRole('dialog')
    expect(within(volunteerDialog).getByRole('heading', { name: 'Add volunteer' })).toBeTruthy()
    fireEvent.change(within(volunteerDialog).getByLabelText('Name'), { target: { value: 'Bilal Khan' } })
    fireEvent.change(within(volunteerDialog).getByLabelText('Phone'), { target: { value: '03001234567' } })
    fireEvent.change(within(volunteerDialog).getByLabelText(/Skills/), { target: { value: 'First aid' } })
    fireEvent.click(within(volunteerDialog).getByRole('button', { name: 'Add volunteer' }))

    await waitFor(() => {
      expect(addVolunteer).toHaveBeenCalledWith({
        name: 'Bilal Khan',
        phone: '03001234567',
        skills: ['First aid'],
        teamId: null,
        available: true,
      })
    })
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })

  it('allows coordinators and admins to create and delete response teams via popups', async () => {
    vi.spyOn(api, 'teams').mockResolvedValue([{ id: 'team-01', name: 'Rescue Team Alpha', memberCount: 10 }])
    vi.spyOn(api, 'volunteers').mockResolvedValue([
      { id: 'vol-a', name: 'Amina Bibi', phone: '03009998888', skills: ['First aid'], teamId: 'team-01', available: true },
    ])
    const addTeam = vi.spyOn(api, 'addTeam').mockResolvedValue({ id: 'team-02', name: 'Boat Unit', memberCount: 12 })
    const deleteTeam = vi.spyOn(api, 'deleteTeam').mockResolvedValue(undefined)

    render(
      <MemoryRouter>
        <ReliefPage />
      </MemoryRouter>,
    )

    expect(screen.getByRole('button', { name: 'Supply stock & Volunteers' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Response teams & Allocations' }))

    const teamsSection = await screen.findByRole('region', { name: 'Response teams' })
    expect(await within(teamsSection).findByRole('heading', { name: 'Rescue Team Alpha' })).toBeTruthy()
    expect(within(teamsSection).getByText('Amina Bibi')).toBeTruthy()
    expect(within(teamsSection).getByText('First aid')).toBeTruthy()
    expect(within(teamsSection).getByText('03009998888')).toBeTruthy()

    const addTeamBtn = within(teamsSection).getByRole('button', { name: 'Add team' })
    await waitFor(() => {
      expect((addTeamBtn as HTMLButtonElement).disabled).toBe(false)
    })
    fireEvent.click(addTeamBtn)

    const addDialog = screen.getByRole('dialog')
    fireEvent.change(within(addDialog).getByLabelText('Team name'), { target: { value: 'Boat Unit' } })
    fireEvent.change(within(addDialog).getByLabelText('Members'), { target: { value: '12' } })
    fireEvent.click(within(addDialog).getByRole('button', { name: 'Add team' }))

    await waitFor(() => {
      expect(addTeam).toHaveBeenCalledWith({ name: 'Boat Unit', memberCount: 12 })
    })
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    const alphaRow = within(teamsSection).getByRole('heading', { name: 'Rescue Team Alpha' }).closest('li') as HTMLElement
    await waitFor(() => {
      expect((within(alphaRow).getByRole('button', { name: 'Delete team' }) as HTMLButtonElement).disabled).toBe(false)
    })
    fireEvent.click(within(alphaRow).getByRole('button', { name: 'Delete team' }))

    const deleteDialog = screen.getByRole('dialog')
    fireEvent.click(within(deleteDialog).getByRole('button', { name: 'Confirm deletion' }))

    await waitFor(() => {
      expect(deleteTeam).toHaveBeenCalledWith('team-01')
    })
  })
})
