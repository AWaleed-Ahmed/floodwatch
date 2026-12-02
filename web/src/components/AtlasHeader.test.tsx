import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import type { Role } from '../api/session'
import { setHeaderWeather } from '../hooks/useHeaderWeather'
import { resetSelectedArea } from '../hooks/useSelectedArea'
import { signIn } from '../test/session'
import { AtlasHeader } from './AtlasHeader'

function navLinks(role?: Role) {
  if (role) signIn(role)
  render(<MemoryRouter><AtlasHeader /></MemoryRouter>)
  const nav = screen.getByRole('navigation')
  return within(nav).getAllByRole('link').map((link) => link.getAttribute('href'))
}

const PUBLIC = ['/dashboard', '/risk', '/shelters', '/safety']

describe('AtlasHeader navigation', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    setHeaderWeather(null)
    resetSelectedArea()
  })

  it('shows public pages and Request help to a visitor', () => {
    expect(navLinks()).toEqual([...PUBLIC, '/request-help'])
  })

  it('adds Alerts for a resident', () => {
    expect(navLinks('RESIDENT')).toEqual([...PUBLIC, '/request-help', '/alerts'])
  })

  it('shows incidents and relief to a responder, but not admin tools', () => {
    expect(navLinks('RESPONDER')).toEqual([...PUBLIC, '/incidents', '/relief'])
  })

  it('shows every staff page to an admin', () => {
    expect(navLinks('ADMIN')).toEqual([...PUBLIC, '/alerts', '/incidents', '/relief', '/admin'])
  })

  it('changes Log in to Account once signed in', () => {
    signIn('COORDINATOR')
    render(<MemoryRouter><AtlasHeader /></MemoryRouter>)
    expect(screen.getByRole('link', { name: 'Account' })).toBeTruthy()
  })

  it('renders Stay Safe card, Call 1122 button, sector selector, and live header weather', async () => {
    vi.spyOn(api, 'areas').mockResolvedValue([
      { id: 'i-9', name: 'I-9', latitude: 33.6575, longitude: 73.0556, riverName: 'Nullah Lai' },
      { id: 'f-10', name: 'F-10', latitude: 33.6941, longitude: 73.0123, riverName: 'Nullah Lai' },
    ])
    setHeaderWeather({
      areaId: 'i-9',
      summary: { temperatureC: 24, weatherCode: 61, conditionKey: 'lightRain', icon: 'light-rain' },
    })

    render(<MemoryRouter><AtlasHeader /></MemoryRouter>)

    expect(screen.getByText('Stay Safe')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Call 1122' }).getAttribute('href')).toBe('tel:1122')

    const select = await screen.findByLabelText('Sector')
    expect((select as HTMLSelectElement).value).toBe('i-9')
    expect(screen.getByText('24°C')).toBeTruthy()
    expect(screen.getByText('Light Rain')).toBeTruthy()

    fireEvent.change(select, { target: { value: 'f-10' } })
    expect((select as HTMLSelectElement).value).toBe('f-10')
  })
})
