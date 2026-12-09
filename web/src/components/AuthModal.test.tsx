import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import type { Area } from '../api/types'
import { closeAuthModal, openAuthModal } from '../hooks/useAuthModal'
import { TERMS_VERSION } from '../lib/terms'
import { AuthModal } from './AuthModal'

const AREAS: Area[] = [
  { id: 'g-9', name: 'G-9', latitude: 33.69, longitude: 73.03, riverName: 'Nullah Lai' },
  { id: 'f-7', name: 'F-7', latitude: 33.72, longitude: 73.05, riverName: 'Nullah Lai' },
  { id: 'peshawar-1', name: 'Town I', latitude: 34, longitude: 71.5, riverName: 'Kabul River', city: 'Peshawar', experimental: true },
]

function openSignUp() {
  vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
  render(<MemoryRouter><AuthModal /></MemoryRouter>)
  act(() => openAuthModal('signup'))
}

describe('AuthModal sign-up', () => {
  afterEach(() => {
    act(() => closeAuthModal())
    vi.restoreAllMocks()
  })

  it('says next to the Sign up button that signing up accepts the Terms of Service, with a link to /terms', async () => {
    openSignUp()
    const note = await screen.findByText((_, element) => element?.id === 'fw-auth-terms')
    expect(note.textContent).toBe('By signing up you agree to the Terms of Service.')
    const link = within(note).getByRole('link', { name: 'Terms of Service' })
    expect(link.getAttribute('href')).toBe('/terms')
    expect(link.getAttribute('target')).toBe('_blank')
    const submit = screen.getByRole('button', { name: 'Create account' })
    expect(submit.getAttribute('aria-describedby')).toBe('fw-auth-terms')
    expect(screen.queryByRole('checkbox')).toBeNull()
  })

  it('lists all areas including other cities and sends the area, terms version and acceptance', async () => {
    const register = vi.spyOn(api, 'register').mockRejectedValue(new Error('offline'))
    openSignUp()
    const trigger = await screen.findByLabelText('Your area')
    await waitFor(() => expect(trigger.hasAttribute('disabled')).toBe(false))
    fireEvent.click(trigger)
    const listbox = screen.getByRole('listbox', { name: 'Your area' })
    expect(within(listbox).getAllByRole('option')).toHaveLength(3)
    expect(within(listbox).getByRole('option', { name: 'Town I' })).toBeTruthy()
    fireEvent.click(trigger)

    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Ali Khan' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ali@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Choose your area for flood alerts.')).toBeTruthy()
    expect(register).not.toHaveBeenCalled()

    fireEvent.click(trigger)
    fireEvent.click(within(screen.getByRole('listbox', { name: 'Your area' })).getByRole('option', { name: 'Town I' }))
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    await waitFor(() => expect(register).toHaveBeenCalledWith({
      email: 'ali@example.com',
      password: 'password123',
      displayName: 'Ali Khan',
      areaId: 'peshawar-1',
      termsVersion: TERMS_VERSION,
      acceptTerms: true,
    }))
  })

  it('does not show the terms note on the sign-in form', async () => {
    render(<MemoryRouter><AuthModal /></MemoryRouter>)
    act(() => openAuthModal('signin'))
    await screen.findByRole('dialog')
    expect(screen.queryByText(/By signing up you agree/)).toBeNull()
  })
})
