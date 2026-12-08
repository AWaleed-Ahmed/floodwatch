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
    localStorage.removeItem('floodwatch.areaId')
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

  it('offers experimental city areas and preserves a saved area selection', async () => {
    vi.spyOn(api, 'areas').mockResolvedValue([
      { id: 'i-9', name: 'I-9', latitude: 33.6575, longitude: 73.0556, riverName: 'Nullah Lai' },
      { id: 'f-10', name: 'F-10', latitude: 33.6941, longitude: 73.0123, riverName: 'Nullah Lai' },
      { id: 'town-i', name: 'Town I', latitude: 34.01, longitude: 71.58, riverName: 'Unverified', city: 'Peshawar', experimental: true },
      { id: 'town-ii', name: 'Town II', latitude: 34.10, longitude: 71.54, riverName: 'Unverified', city: 'Peshawar', experimental: true },
    ])
    localStorage.setItem('floodwatch.areaId', 'town-ii')
    setHeaderWeather({
      areaId: 'town-ii',
      summary: { temperatureC: 24, weatherCode: 61, conditionKey: 'lightRain', icon: 'light-rain' },
    })

    render(<MemoryRouter><AtlasHeader /></MemoryRouter>)

    expect(screen.getByRole('link', { name: 'Call 1122' }).getAttribute('href')).toBe('tel:1122')

    const place = await screen.findByRole('button', { name: /Town II.*Peshawar.*Change area/ })
    expect(place.getAttribute('aria-expanded')).toBe('false')
    expect(localStorage.getItem('floodwatch.areaId')).toBe('town-ii')
    expect(screen.getByText('24°C')).toBeTruthy()
    expect(screen.getByText('Light Rain')).toBeTruthy()

    fireEvent.click(place)
    expect(place.getAttribute('aria-expanded')).toBe('true')
    const panel = screen.getByRole('dialog', { name: 'Choose your area' })
    const cities = within(panel).getByRole('list', { name: 'Cities' })
    expect(within(cities).getAllByRole('button').map((city) => city.textContent)).toEqual(['Islamabad2', 'Peshawar2'])
    expect(within(panel).getByRole('button', { name: 'Town II' }).getAttribute('aria-pressed')).toBe('true')

    // Another city's areas show without changing the selection; tapping one picks it and closes the panel.
    fireEvent.click(within(cities).getByRole('button', { name: /Islamabad/ }))
    fireEvent.click(within(panel).getByRole('button', { name: 'F-10' }))
    expect(localStorage.getItem('floodwatch.areaId')).toBe('f-10')
    expect(place.getAttribute('aria-expanded')).toBe('false')

    // Search ignores case and hyphens, across every city.
    fireEvent.click(place)
    fireEvent.change(within(panel).getByRole('searchbox', { name: 'Search areas or cities' }), { target: { value: 'i9' } })
    expect(within(panel).getAllByRole('button').map((button) => button.textContent)).toEqual(['Use my location', 'I-9'])
    fireEvent.change(within(panel).getByRole('searchbox'), { target: { value: 'karachi' } })
    expect(within(panel).getByText('No area matches “karachi”.')).toBeTruthy()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(place.getAttribute('aria-expanded')).toBe('false')
  })
})

describe('AtlasHeader top bar', () => {
  it('links the FloodWatch wordmark home and has no Stay Safe card', () => {
    render(<MemoryRouter><AtlasHeader /></MemoryRouter>)
    expect(screen.getByRole('link', { name: 'FloodWatch' }).getAttribute('href')).toBe('/')
    expect(screen.queryByText('Stay Safe')).toBeNull()
  })

  it('opens and closes the page links on small screens with the menu button', () => {
    render(<MemoryRouter><AtlasHeader /></MemoryRouter>)
    const toggle = screen.getByRole('button', { name: 'Menu' })
    expect(screen.getByRole('navigation').getAttribute('data-open')).toBeNull()
    fireEvent.click(toggle)
    expect(screen.getByRole('navigation').getAttribute('data-open')).toBe('true')
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(toggle)
    expect(screen.getByRole('navigation').getAttribute('data-open')).toBeNull()
    fireEvent.click(toggle)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.getByRole('navigation').getAttribute('data-open')).toBeNull()
  })
})
