import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import { endSession, startSession } from '../api/session'
import { SafetyInfoPage } from '../pages/SafetyInfoPage'

describe('VolunteerRegisterModal via SafetyInfoPage', () => {
  beforeEach(() => {
    startSession({
      token: 'tok-res1',
      expiresAt: '2099-01-01T00:00:00Z',
      username: 'resident1',
      displayName: 'Resident One',
      role: 'RESIDENT',
    })
  })

  afterEach(() => {
    endSession('logout')
    vi.restoreAllMocks()
  })

  it('opens the volunteer registration popup for signed-in residents and submits via api.registerVolunteer', async () => {
    const registerVolunteer = vi.spyOn(api, 'registerVolunteer').mockResolvedValue({
      id: 'vol-99',
      name: 'Resident One',
      phone: '03001234567',
      skills: ['First aid', 'Driving'],
      teamId: null,
      available: true,
    })

    render(
      <MemoryRouter>
        <SafetyInfoPage />
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('button', { name: /Register as volunteer/ }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Register as volunteer' })).toBeTruthy()
    expect((within(dialog).getByLabelText('Name') as HTMLInputElement).value).toBe('Resident One')

    fireEvent.change(within(dialog).getByLabelText('Phone'), { target: { value: '03001234567' } })
    fireEvent.change(within(dialog).getByLabelText(/Skills/), { target: { value: 'First aid, Driving' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Register as volunteer' }))

    await waitFor(() => {
      expect(registerVolunteer).toHaveBeenCalledWith({
        name: 'Resident One',
        phone: '03001234567',
        skills: ['First aid', 'Driving'],
        available: true,
      })
    })
    expect(await within(dialog).findByText(/You are registered as a volunteer/)).toBeTruthy()
  })
})
