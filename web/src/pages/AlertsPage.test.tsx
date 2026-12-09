import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import type { Area, FloodAlert } from '../api/types'
import type { AlertNotificationSettings } from '../hooks/useAlertNotifications'
import { resetSelectedArea } from '../hooks/useSelectedArea'
import { resetLocation } from '../lib/location'
import { signIn } from '../test/session'
import { AlertsPage } from './AlertsPage'

let mapClickHandler: ((event: { latlng: { lat: number; lng: number } }) => void) | null = null
const mockMap = {
  getZoom: () => 12,
  setView: vi.fn(),
}

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children, center }: { children: ReactNode; center: [number, number] }) => (
    <div data-testid="alerts-map-mock" data-center={center.join(',')}>
      {children}
    </div>
  ),
  TileLayer: () => null,
  CircleMarker: ({ center, children }: { center: [number, number]; children?: ReactNode }) => (
    <div data-testid="alerts-map-pin" data-center={center.join(',')}>
      {children}
    </div>
  ),
  Tooltip: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
  useMap: () => mockMap,
  useMapEvents: (handlers: { click?: (event: { latlng: { lat: number; lng: number } }) => void }) => {
    mapClickHandler = handlers.click ?? null
    return mockMap
  },
}))

const AREAS: Area[] = [
  { id: 'i-9', name: 'I-9', latitude: 33.6575, longitude: 73.0556, riverName: 'Nullah Lai' },
  { id: 'f-10', name: 'F-10', latitude: 33.6941, longitude: 73.0123, riverName: 'Nullah Lai' },
]

const NOTIFICATIONS: AlertNotificationSettings = {
  supported: false,
  enabled: false,
  permission: 'default',
  failed: false,
  prompting: false,
  enable: async () => undefined,
}

const SAMPLE_ALERT: FloodAlert = {
  id: 'alert-1',
  areaId: 'i-9',
  level: 'MEDIUM',
  message: 'Moderate flood risk expected in I-9.',
  reason: 'River flow exceeded threshold.',
  createdAt: '2026-12-09T10:00:00Z',
  demo: false,
}

function renderAlerts(initialEntry = '/alerts', notifications: AlertNotificationSettings = NOTIFICATIONS) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AlertsPage notifications={notifications} />
    </MemoryRouter>,
  )
}

describe('AlertsPage', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    resetLocation()
    resetSelectedArea()
    mapClickHandler = null
    mockMap.setView.mockClear()
    signIn('RESIDENT')
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
    sessionStorage.clear()
    resetLocation()
    resetSelectedArea()
  })

  it('defaults to the Inbox tab and asks users with no subscriptions to create one first', async () => {
    vi.spyOn(api, 'subscriptions').mockResolvedValue([])
    vi.spyOn(api, 'alertInbox').mockResolvedValue([])

    renderAlerts()

    const inboxTab = screen.getByRole('tab', { name: /Inbox/i })
    const subsTab = screen.getByRole('tab', { name: /Subscriptions/i })
    expect(inboxTab.getAttribute('aria-selected')).toBe('true')
    expect(subsTab.getAttribute('aria-selected')).toBe('false')

    expect(await screen.findByRole('heading', { name: 'Create a subscription first' })).toBeTruthy()
    expect(screen.queryByText('No alerts match your subscriptions for the past seven days.')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Create subscription' }))

    expect(subsTab.getAttribute('aria-selected')).toBe('true')
    expect(inboxTab.getAttribute('aria-selected')).toBe('false')
    expect(screen.getByRole('heading', { name: 'Area subscriptions' })).toBeTruthy()
  })

  it('saves a subscription in the Subscriptions tab and then shows alerts in the Inbox tab', async () => {
    vi.spyOn(api, 'subscriptions').mockResolvedValue([])
    const alertInbox = vi.spyOn(api, 'alertInbox')
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([SAMPLE_ALERT])
    const saveSubscription = vi.spyOn(api, 'saveSubscription').mockResolvedValue({
      id: 'sub-1',
      userId: 'resident1',
      areaId: 'i-9',
      minLevel: 'MEDIUM',
      createdAt: '2026-12-09T10:00:00Z',
    })

    renderAlerts()

    await screen.findByRole('heading', { name: 'Create a subscription first' })
    fireEvent.click(screen.getByRole('button', { name: 'Create subscription' }))

    const followButton = await screen.findByRole('button', { name: 'Follow area' })
    await waitFor(() => expect(followButton.hasAttribute('disabled')).toBe(false))
    fireEvent.click(followButton)

    await waitFor(() => expect(saveSubscription).toHaveBeenCalledWith('i-9', 'MEDIUM'))
    expect(await screen.findByText('Now following I-9.')).toBeTruthy()

    const subsList = document.getElementById('alert-subscriptions-list')
    expect(subsList).toBeTruthy()
    expect(within(subsList!).getByText('I-9')).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: /Inbox/i }))
    await waitFor(() => expect(alertInbox).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('Moderate flood risk expected in I-9.')).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Create a subscription first' })).toBeNull()
  })

  it('opens on the Subscriptions tab when navigated with an area query param', async () => {
    vi.spyOn(api, 'subscriptions').mockResolvedValue([])
    vi.spyOn(api, 'alertInbox').mockResolvedValue([])

    renderAlerts('/alerts?area=f-10')

    const subsTab = screen.getByRole('tab', { name: /Subscriptions/i })
    const inboxTab = screen.getByRole('tab', { name: /Inbox/i })
    expect(subsTab.getAttribute('aria-selected')).toBe('true')
    expect(inboxTab.getAttribute('aria-selected')).toBe('false')
    expect(await screen.findByRole('heading', { name: 'Area subscriptions' })).toBeTruthy()
    expect(await screen.findByRole('combobox', { name: 'Area' })).toBeTruthy()
  })

  it('asks the user to turn on browser notifications on the Subscriptions tab and calls enable() when following an area', async () => {
    const enable = vi.fn(async () => undefined)
    vi.spyOn(api, 'subscriptions').mockResolvedValue([])
    vi.spyOn(api, 'alertInbox').mockResolvedValue([])
    const saveSubscription = vi.spyOn(api, 'saveSubscription').mockResolvedValue({
      id: 'sub-1',
      userId: 'resident1',
      areaId: 'i-9',
      minLevel: 'MEDIUM',
      createdAt: '2026-12-09T10:00:00Z',
    })

    renderAlerts('/alerts?area=i-9', {
      ...NOTIFICATIONS,
      supported: true,
      enabled: false,
      permission: 'default',
      enable,
    })

    expect(await screen.findByText(/Turn on browser notifications to receive flood alerts/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Enable browser notifications' })).toBeTruthy()

    const followButton = await screen.findByRole('button', { name: 'Follow area' })
    await waitFor(() => expect(followButton.hasAttribute('disabled')).toBe(false))
    fireEvent.click(followButton)

    await waitFor(() => expect(enable).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(saveSubscription).toHaveBeenCalledWith('i-9', 'MEDIUM'))
  })

  it('keeps the Inbox tab free of browser/email notification status text and never allows turning off notifications', async () => {
    vi.spyOn(api, 'subscriptions').mockResolvedValue([
      {
        id: 'sub-1',
        userId: 'resident1',
        areaId: 'i-9',
        minLevel: 'MEDIUM',
        createdAt: '2026-12-09T10:00:00Z',
      },
    ])
    vi.spyOn(api, 'alertInbox').mockResolvedValue([SAMPLE_ALERT])

    renderAlerts('/alerts', {
      ...NOTIFICATIONS,
      supported: true,
      enabled: true,
      permission: 'granted',
    })

    expect(await screen.findByText('Moderate flood risk expected in I-9.')).toBeTruthy()
    expect(screen.queryByText(/Browser notifications arrive while FloodWatch is open/)).toBeNull()
    expect(screen.queryByText('Browser notifications are on.')).toBeNull()
    expect(screen.queryByText(/Flood alerts for the areas you follow can also be emailed/)).toBeNull()
    expect(screen.queryByText(/Your email alert setting could not be loaded or saved/)).toBeNull()
    expect(screen.queryByRole('button', { name: /Turn off browser notifications/i })).toBeNull()
  })

  it('renders the map panel next to the subscription form and selects the nearest area when clicked', async () => {
    vi.spyOn(api, 'subscriptions').mockResolvedValue([])
    vi.spyOn(api, 'alertInbox').mockResolvedValue([])

    renderAlerts('/alerts?area=i-9')

    expect(await screen.findByRole('heading', { name: 'Select area on map' })).toBeTruthy()
    const areaTrigger = await screen.findByRole('combobox', { name: 'Area' })
    expect(areaTrigger.textContent).toContain('I-9')

    expect(mapClickHandler).toBeTruthy()
    act(() => {
      mapClickHandler?.({ latlng: { lat: 33.6941, lng: 73.0123 } })
    })

    expect(areaTrigger.textContent).toContain('F-10')
  })

  it('allows following experimental city areas just like Islamabad sectors', async () => {
    vi.spyOn(api, 'areas').mockResolvedValue([
      ...AREAS,
      { id: 'town-i', name: 'Town I', latitude: 34.01, longitude: 71.58, riverName: 'Unverified', city: 'Peshawar', experimental: true },
    ])
    vi.spyOn(api, 'subscriptions').mockResolvedValue([])
    vi.spyOn(api, 'alertInbox').mockResolvedValue([])
    const saveSubscription = vi.spyOn(api, 'saveSubscription').mockResolvedValue({
      id: 'sub-town',
      userId: 'resident1',
      areaId: 'town-i',
      minLevel: 'MEDIUM',
      createdAt: '2026-12-09T10:00:00Z',
    })

    renderAlerts('/alerts?area=town-i')

    const followButton = await screen.findByRole('button', { name: 'Follow area' })
    await waitFor(() => expect(followButton.hasAttribute('disabled')).toBe(false))
    expect(screen.queryByText(/Alerts are unavailable for experimental areas/i)).toBeNull()

    fireEvent.click(followButton)
    await waitFor(() => expect(saveSubscription).toHaveBeenCalledWith('town-i', 'MEDIUM'))
  })
})
