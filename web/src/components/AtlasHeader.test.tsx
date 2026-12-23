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

  it('shows only public pages to a signed-out visitor', () => {
    expect(navLinks()).toEqual(PUBLIC)
  })

  it('adds Alerts for a resident', () => {
    expect(navLinks('RESIDENT')).toEqual([...PUBLIC, '/request-help', '/alerts'])
  })

  it('shows their own cases, incidents and relief to a responder, but not admin tools', () => {
    expect(navLinks('RESPONDER')).toEqual([...PUBLIC, '/my-cases', '/incidents', '/relief'])
  })

  it('shows every staff page to an admin', () => {
    expect(navLinks('ADMIN')).toEqual([...PUBLIC, '/alerts', '/incidents', '/relief', '/admin'])
  })

  it('changes Log in to Account once signed in', () => {
    signIn('COORDINATOR')
    render(<MemoryRouter><AtlasHeader /></MemoryRouter>)
    expect(screen.getByRole('button', { name: 'Account' })).toBeTruthy()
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

    const cityTrigger = await screen.findByRole('combobox', { name: 'City' })
    const areaTrigger = screen.getByRole('combobox', { name: 'Area' })
    expect(cityTrigger.textContent).toContain('Peshawar')
    expect(areaTrigger.textContent).toContain('Town II')
    expect(localStorage.getItem('floodwatch.areaId')).toBe('town-ii')
    expect(screen.getByText('24°C')).toBeTruthy()
    expect(screen.getByText('Light Rain')).toBeTruthy()

    // Open City dropdown and verify both cities + search filtering
    fireEvent.click(cityTrigger)
    const cityListbox = screen.getByRole('listbox', { name: 'City' })
    expect(within(cityListbox).getAllByRole('option').map((o) => o.textContent)).toEqual([
      expect.stringContaining('Islamabad'),
      expect.stringContaining('Peshawar'),
    ])
    const citySearch = screen.getByRole('searchbox', { name: 'Search city…' })
    fireEvent.change(citySearch, { target: { value: 'isl' } })
    expect(within(cityListbox).getAllByRole('option')).toHaveLength(1)
    expect(within(cityListbox).getByRole('option').textContent).toContain('Islamabad')

    // Switch back to Peshawar, then open Area dropdown and search/select Town I
    fireEvent.change(citySearch, { target: { value: 'zzz' } })
    expect(within(cityListbox).getByRole('status').textContent).toBe('No matching cities')
    fireEvent.click(cityTrigger)

    fireEvent.click(areaTrigger)
    const areaListbox = screen.getByRole('listbox', { name: 'Area' })
    expect(within(areaListbox).getAllByRole('option').map((o) => o.textContent)).toEqual(['Town I', 'Town II'])
    const areaSearch = screen.getByRole('searchbox', { name: 'Search area…' })
    fireEvent.change(areaSearch, { target: { value: 'town i' } })
    fireEvent.click(within(areaListbox).getAllByRole('option')[0])
    expect(areaTrigger.textContent).toContain('Town I')
    expect(localStorage.getItem('floodwatch.areaId')).toBe('town-i')
  })

  it('ranks prefix matches before substring matches when searching cities and areas', async () => {
    localStorage.setItem('floodwatch.areaId', 'bhara-kahu')
    vi.spyOn(api, 'areas').mockResolvedValue([
      { id: 'charsadda-1', name: 'Charsadda', latitude: 34.15, longitude: 71.74, riverName: 'Unverified', city: 'Charsadda' },
      { id: 'peshawar-1', name: 'Peshawar', latitude: 34.01, longitude: 71.58, riverName: 'Unverified', city: 'Peshawar' },
      { id: 'hyd-1', name: 'Latifabad', latitude: 25.37, longitude: 68.35, riverName: 'Indus River', city: 'Hyderabad' },
      { id: 'bhara-kahu', name: 'Bhara Kahu', latitude: 33.74, longitude: 73.18, riverName: 'Nullah Lai', city: 'Islamabad' },
      { id: 'h-11', name: 'H-11', latitude: 33.66, longitude: 72.99, riverName: 'Nullah Lai', city: 'Islamabad' },
    ])

    render(<MemoryRouter><AtlasHeader /></MemoryRouter>)

    const cityTrigger = await screen.findByRole('combobox', { name: 'City' })
    fireEvent.click(cityTrigger)
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search city…' }), { target: { value: 'h' } })
    const cityOptions = within(screen.getByRole('listbox', { name: 'City' })).getAllByRole('option')
    expect(cityOptions.map((o) => o.textContent)).toEqual([
      expect.stringContaining('Hyderabad'),
      expect.stringContaining('Charsadda'),
      expect.stringContaining('Peshawar'),
    ])
    fireEvent.click(cityTrigger)

    const areaTrigger = screen.getByRole('combobox', { name: 'Area' })
    fireEvent.click(areaTrigger)
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search area…' }), { target: { value: 'h' } })
    const areaOptions = within(screen.getByRole('listbox', { name: 'Area' })).getAllByRole('option')
    expect(areaOptions.map((o) => o.textContent)).toEqual(['H-11', 'Bhara Kahu'])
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
  })
})
