import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { forecastDrill } from '../lib/floodDecision'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import type { Area } from '../api/types'
import { resetSelectedArea } from '../hooks/useSelectedArea'
import { resetLocation } from '../lib/location'
import { HelpRequestPage } from './HelpRequestPage'

let mapClickHandler: ((event: { latlng: { lat: number; lng: number } }) => void) | null = null
const mockMap = {
  getZoom: () => 13,
  setView: vi.fn(),
  getBounds: () => ({ contains: () => true }),
}

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children, center }: { children: ReactNode; center: [number, number] }) => (
    <div data-testid="help-map-mock" data-center={center.join(',')}>
      {children}
    </div>
  ),
  TileLayer: () => null,
  CircleMarker: ({ center }: { center: [number, number] }) => (
    <div data-testid="help-map-pin" data-center={center.join(',')} />
  ),
  useMap: () => mockMap,
  useMapEvents: (handlers: { click?: (event: { latlng: { lat: number; lng: number } }) => void }) => {
    mapClickHandler = handlers.click ?? null
    return mockMap
  },
}))

const AREAS: Area[] = [
  { id: 'i-9', name: 'I-9', latitude: 33.6575, longitude: 73.0556, riverName: 'Nullah Lai' },
  { id: 'f-10', name: 'F-10', latitude: 33.6941, longitude: 73.0123, riverName: 'Nullah Lai' },
  { id: 'town-i', name: 'Town I', latitude: 34.01, longitude: 71.58, riverName: 'Unverified', city: 'Peshawar', experimental: true },
]

describe('HelpRequestPage', () => {
  it('requires choosing the fictional point and submits the drill without a phone number', async () => {
    const request = vi.spyOn(api, 'requestHelp').mockResolvedValue({
      id: 'drill', status: 'OPEN', people: 2, need: 'RESCUE', updatedAt: '2026-12-09T12:00:00Z',
    })
    render(<MemoryRouter initialEntries={['/help?practice=forecast']}><HelpRequestPage /></MemoryRouter>)
    await screen.findByRole('heading', { name: 'Help request details' })
    const submit = screen.getByRole<HTMLButtonElement>('button', { name: 'Send help request' })
    expect(submit.disabled).toBe(true)
    expect(screen.queryByLabelText(/contact number/i)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Use the practice location' }))
    fireEvent.change(screen.getByLabelText('Number of people'), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('combobox', { name: 'What help is needed?' }))
    fireEvent.click(screen.getByRole('option', { name: 'Rescue' }))
    fireEvent.click(submit)
    await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({
      latitude: Number(forecastDrill.latitude), longitude: Number(forecastDrill.longitude), phone: '',
    })))
  })

  beforeEach(() => {
    localStorage.clear()
    resetLocation()
    resetSelectedArea()
    mapClickHandler = null
    mockMap.setView.mockClear()
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    vi.spyOn(api, 'myHelpRequest').mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
    resetLocation()
    resetSelectedArea()
  })

  it('omits latitude and longitude inputs, shows city/area selector and map side-by-side, and submits with selected area coordinates', async () => {
    const requestHelp = vi.spyOn(api, 'requestHelp').mockResolvedValue({
      id: 'req-1',
      status: 'OPEN',
      people: 3,
      need: 'RESCUE',
      updatedAt: '2026-12-09T12:00:00Z',
    })

    render(<MemoryRouter><HelpRequestPage /></MemoryRouter>)

    const formHeading = await screen.findByRole('heading', { name: 'Help request details' })
    const mapHeading = screen.getByRole('heading', { name: 'Select on map' })
    expect(formHeading).toBeTruthy()
    expect(mapHeading).toBeTruthy()

    expect(screen.queryByLabelText(/latitude/i)).toBeNull()
    expect(screen.queryByLabelText(/longitude/i)).toBeNull()

    const cityTrigger = await screen.findByRole('combobox', { name: 'City' })
    const areaTrigger = screen.getByRole('combobox', { name: 'Area' })
    expect(cityTrigger.textContent).toContain('Islamabad')
    expect(areaTrigger.textContent).toContain('I-9')

    expect(screen.getByTestId('help-map-pin').getAttribute('data-center')).toBe('33.6575,73.0556')

    fireEvent.change(screen.getByLabelText('Number of people'), { target: { value: '3' } })
    fireEvent.click(screen.getByRole('combobox', { name: 'What help is needed?' }))
    fireEvent.click(within(screen.getByRole('listbox', { name: 'What help is needed?' })).getByRole('option', { name: 'Rescue' }))
    fireEvent.change(screen.getByLabelText('Contact number (optional, visible to staff)'), { target: { value: '03001234567' } })
    fireEvent.change(screen.getByLabelText('Note (optional)'), { target: { value: 'Water near main street' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send help request' }))

    await waitFor(() =>
      expect(requestHelp).toHaveBeenCalledWith({
        latitude: 33.6575,
        longitude: 73.0556,
        people: 3,
        need: 'RESCUE',
        phone: '03001234567',
        note: 'Water near main street',
      }),
    )
  })

  it('updates the submitted coordinates when the user changes city and area', async () => {
    const requestHelp = vi.spyOn(api, 'requestHelp').mockResolvedValue({
      id: 'req-2',
      status: 'OPEN',
      people: 2,
      need: 'MEDICAL',
      updatedAt: '2026-12-09T12:05:00Z',
    })

    render(<MemoryRouter><HelpRequestPage /></MemoryRouter>)

    const cityTrigger = await screen.findByRole('combobox', { name: 'City' })
    fireEvent.click(cityTrigger)
    const cityListbox = screen.getByRole('listbox', { name: 'City' })
    fireEvent.click(within(cityListbox).getByRole('option', { name: /Peshawar/ }))

    expect(cityTrigger.textContent).toContain('Peshawar')
    expect(screen.getByRole('combobox', { name: 'Area' }).textContent).toContain('Town I')
    expect(screen.getByTestId('help-map-pin').getAttribute('data-center')).toBe('34.01,71.58')

    fireEvent.change(screen.getByLabelText('Number of people'), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('combobox', { name: 'What help is needed?' }))
    fireEvent.click(within(screen.getByRole('listbox', { name: 'What help is needed?' })).getByRole('option', { name: 'Medical help' }))
    fireEvent.click(screen.getByRole('button', { name: 'Send help request' }))

    await waitFor(() =>
      expect(requestHelp).toHaveBeenCalledWith({
        latitude: 34.01,
        longitude: 71.58,
        people: 2,
        need: 'MEDICAL',
        phone: '',
        note: '',
      }),
    )
  })

  it('allows pinning on the map, rejects pins outside Pakistan, and resets back to the selected area', async () => {
    const requestHelp = vi.spyOn(api, 'requestHelp').mockResolvedValue({
      id: 'req-3',
      status: 'OPEN',
      people: 4,
      need: 'SUPPLIES',
      updatedAt: '2026-12-09T12:10:00Z',
    })

    render(<MemoryRouter><HelpRequestPage /></MemoryRouter>)
    await screen.findByRole('combobox', { name: 'City' })

    expect(mapClickHandler).toBeTruthy()
    act(() => {
      mapClickHandler?.({ latlng: { lat: 10, lng: 10 } })
    })
    expect(screen.getByText('Choose a location within Pakistan.')).toBeTruthy()

    act(() => {
      mapClickHandler?.({ latlng: { lat: 33.7, lng: 73.01 } })
    })
    expect(screen.queryByText('Choose a location within Pakistan.')).toBeNull()
    expect(screen.getByTestId('help-map-pin').getAttribute('data-center')).toBe('33.7,73.01')

    const resetButton = screen.getByRole('button', { name: 'Use selected area' })
    fireEvent.click(resetButton)
    expect(screen.getByTestId('help-map-pin').getAttribute('data-center')).toBe('33.6941,73.0123')

    act(() => {
      mapClickHandler?.({ latlng: { lat: 33.661, lng: 73.058 } })
    })
    expect(screen.getByTestId('help-map-pin').getAttribute('data-center')).toBe('33.661,73.058')

    fireEvent.change(screen.getByLabelText('Number of people'), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('combobox', { name: 'What help is needed?' }))
    fireEvent.click(within(screen.getByRole('listbox', { name: 'What help is needed?' })).getByRole('option', { name: 'Food and water' }))
    fireEvent.click(screen.getByRole('button', { name: 'Send help request' }))

    await waitFor(() =>
      expect(requestHelp).toHaveBeenCalledWith({
        latitude: 33.661,
        longitude: 73.058,
        people: 4,
        need: 'SUPPLIES',
        phone: '',
        note: '',
      }),
    )
  })
})
