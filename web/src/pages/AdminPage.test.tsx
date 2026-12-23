import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import { endSession, startSession } from '../api/session'
import type { Area, Shelter, StaffAccount } from '../api/types'
import { AdminPage } from './AdminPage'

const AREAS: Area[] = [
  { id: 'i-9', name: 'I-9', latitude: 33.6575, longitude: 73.0556, riverName: 'Nullah Lai' },
  { id: 'f-10', name: 'F-10', latitude: 33.6941, longitude: 73.0123, riverName: 'Nullah Lai' },
  { id: 'town-i', name: 'Town I', latitude: 34.01, longitude: 71.58, riverName: 'Kabul River', city: 'Peshawar' },
  { id: 'town-ii', name: 'Town II', latitude: 34.1, longitude: 71.54, riverName: 'Kabul River', city: 'Peshawar' },
]

const SHELTERS: Shelter[] = [
  {
    id: 'sh-i9',
    areaId: 'i-9',
    name: 'I-9 School Shelter',
    latitude: 33.66,
    longitude: 73.05,
    status: 'OPEN',
    contact: '',
    capacity: 120,
    sample: false,
    statusUpdatedAt: null,
  },
  {
    id: 'sh-f10',
    areaId: 'f-10',
    name: 'F-10 Community Hall',
    latitude: 33.69,
    longitude: 73.01,
    status: 'FULL',
    contact: '',
    capacity: 90,
    sample: false,
    statusUpdatedAt: null,
  },
  {
    id: 'sh-town-i',
    areaId: 'town-i',
    name: 'Peshawar Town I Camp',
    latitude: 34.01,
    longitude: 71.58,
    status: 'OPEN',
    contact: '',
    capacity: 150,
    sample: false,
    statusUpdatedAt: null,
  },
]

const STAFF_USERS: StaffAccount[] = [
  { id: 'user-admin1', email: 'admin1@floodwatch.pk', username: 'admin1', displayName: 'Admin One', role: 'ADMIN', teamId: null },
  { id: 'user-admin2', email: 'admin2@floodwatch.pk', username: 'admin2', displayName: 'Admin Two', role: 'ADMIN', teamId: null },
  { id: 'user-coord1', email: 'coordinator1@floodwatch.pk', username: 'coordinator1', displayName: 'Coordinator One', role: 'COORDINATOR', teamId: null },
  { id: 'user-resp1', email: 'responder1@floodwatch.pk', username: 'responder1', displayName: 'Responder One', role: 'RESPONDER', teamId: null },
]

describe('AdminPage', () => {
  beforeEach(() => {
    vi.spyOn(api, 'areas').mockResolvedValue(AREAS)
    vi.spyOn(api, 'shelters').mockResolvedValue(SHELTERS)
    vi.spyOn(api, 'alertRules').mockResolvedValue([])
    vi.spyOn(api, 'staffUsers').mockResolvedValue(STAFF_USERS)
    vi.spyOn(api, 'teams').mockResolvedValue([])
  })

  afterEach(() => {
    endSession('logout')
    vi.restoreAllMocks()
  })

  it('combines Areas and Shelters into one tab with side-by-side panels and filters by city and area', async () => {
    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    )

    expect(screen.getByRole('button', { name: 'Areas & Shelters' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Shelters' })).toBeNull()

    const areasPanel = await screen.findByRole('region', { name: 'Areas' })
    const sheltersPanel = screen.getByRole('region', { name: 'Shelters' })

    // Defaults to the first city (Islamabad), hiding Peshawar areas and shelters.
    expect(await within(areasPanel).findByRole('heading', { name: 'I-9' })).toBeTruthy()
    expect(within(areasPanel).getByRole('heading', { name: 'F-10' })).toBeTruthy()
    expect(within(areasPanel).queryByRole('heading', { name: 'Town I' })).toBeNull()

    expect(within(sheltersPanel).getByRole('heading', { name: 'I-9 School Shelter' })).toBeTruthy()
    expect(within(sheltersPanel).getByRole('heading', { name: 'F-10 Community Hall' })).toBeTruthy()
    expect(within(sheltersPanel).queryByRole('heading', { name: 'Peshawar Town I Camp' })).toBeNull()

    // Search Areas and Shelters directly inside each panel.
    fireEvent.change(within(areasPanel).getByRole('searchbox', { name: 'Search area…' }), { target: { value: 'F-10' } })
    expect(within(areasPanel).getByRole('heading', { name: 'F-10' })).toBeTruthy()
    expect(within(areasPanel).queryByRole('heading', { name: 'I-9' })).toBeNull()
    fireEvent.change(within(areasPanel).getByRole('searchbox', { name: 'Search area…' }), { target: { value: '' } })

    fireEvent.change(within(sheltersPanel).getByRole('searchbox', { name: 'Search shelters…' }), { target: { value: 'Hall' } })
    expect(within(sheltersPanel).getByRole('heading', { name: 'F-10 Community Hall' })).toBeTruthy()
    expect(within(sheltersPanel).queryByRole('heading', { name: 'I-9 School Shelter' })).toBeNull()
    fireEvent.change(within(sheltersPanel).getByRole('searchbox', { name: 'Search shelters…' }), { target: { value: '' } })

    const filterBar = document.querySelector('.fw-admin-filter-bar') as HTMLElement
    expect(filterBar).toBeTruthy()

    // Switch City to Peshawar -> only Peshawar areas and shelters remain visible.
    const cityTrigger = within(filterBar).getByRole('combobox', { name: 'City' })
    fireEvent.click(cityTrigger)
    fireEvent.click(within(filterBar).getByRole('option', { name: /Peshawar/ }))

    expect(within(areasPanel).getByRole('heading', { name: 'Town I' })).toBeTruthy()
    expect(within(areasPanel).getByRole('heading', { name: 'Town II' })).toBeTruthy()
    expect(within(areasPanel).queryByRole('heading', { name: 'I-9' })).toBeNull()

    expect(within(sheltersPanel).getByRole('heading', { name: 'Peshawar Town I Camp' })).toBeTruthy()
    expect(within(sheltersPanel).queryByRole('heading', { name: 'I-9 School Shelter' })).toBeNull()

    // Select a specific Area (Town II) -> both Areas and Shelters panels filter to Town II.
    const areaTrigger = within(filterBar).getByRole('combobox', { name: 'Area' })
    fireEvent.click(areaTrigger)
    fireEvent.click(within(filterBar).getByRole('option', { name: 'Town II' }))

    expect(within(areasPanel).getByRole('heading', { name: 'Town II' })).toBeTruthy()
    expect(within(areasPanel).queryByRole('heading', { name: 'Town I' })).toBeNull()
    expect(within(sheltersPanel).queryByRole('heading', { name: 'Peshawar Town I Camp' })).toBeNull()
    expect(within(sheltersPanel).getByText('No shelters found for this selection.')).toBeTruthy()
  })

  it('combines Alert rules and Demo alerts into one tab showing one selected area rule via City and Area selectors', async () => {
    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    )

    const rulesTab = screen.getByRole('button', { name: 'Alert rules & demo alerts' })
    expect(rulesTab).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Demo alerts' })).toBeNull()

    await screen.findByRole('heading', { name: 'I-9' })
    fireEvent.click(rulesTab)

    const rulesPanel = screen.getByRole('region', { name: 'Alert rules' })
    const demoPanel = screen.getByRole('region', { name: 'Demo alerts' })

    // Only one rule record (first area in Islamabad: I-9) is rendered initially.
    expect(within(rulesPanel).getByRole('heading', { name: 'I-9' })).toBeTruthy()
    expect(within(rulesPanel).queryByRole('heading', { name: 'F-10' })).toBeNull()
    expect(within(rulesPanel).queryByRole('heading', { name: 'Town I' })).toBeNull()
    expect(within(demoPanel).getByRole('combobox', { name: 'Area' }).textContent).toContain('I-9')
    expect(within(demoPanel).getByRole('button', { name: 'Send demo alert' })).toBeTruthy()

    const filterBar = document.querySelector('.fw-admin-filter-bar') as HTMLElement
    expect(filterBar).toBeTruthy()

    const cityTrigger = within(filterBar).getByRole('combobox', { name: 'City' })
    fireEvent.click(cityTrigger)
    fireEvent.click(within(filterBar).getByRole('option', { name: /Peshawar/ }))

    expect(within(rulesPanel).getByRole('heading', { name: 'Town I' })).toBeTruthy()
    expect(within(rulesPanel).queryByRole('heading', { name: 'Town II' })).toBeNull()
    expect(within(rulesPanel).queryByRole('heading', { name: 'I-9' })).toBeNull()
    expect(within(demoPanel).getByRole('combobox', { name: 'Area' }).textContent).toContain('Town I')

    const areaTrigger = within(filterBar).getByRole('combobox', { name: 'Area' })
    fireEvent.click(areaTrigger)
    expect(within(filterBar).queryByRole('option', { name: /All areas/ })).toBeNull()
    fireEvent.click(within(filterBar).getByRole('option', { name: 'Town II' }))

    expect(within(rulesPanel).getByRole('heading', { name: 'Town II' })).toBeTruthy()
    expect(within(rulesPanel).queryByRole('heading', { name: 'Town I' })).toBeNull()
    expect(within(demoPanel).getByRole('combobox', { name: 'Area' }).textContent).toContain('Town II')
  })

  it('opens Add and Edit forms for areas and shelters in popups instead of inline accordions', async () => {
    const createArea = vi.spyOn(api, 'createArea').mockResolvedValue(AREAS[0])

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    )

    const areasPanel = await screen.findByRole('region', { name: 'Areas' })
    const sheltersPanel = screen.getByRole('region', { name: 'Shelters' })
    await within(areasPanel).findByRole('heading', { name: 'I-9' })

    // No inline Area ID form or modal dialog should be visible initially.
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByLabelText(/Area ID/)).toBeNull()

    // Open Add area popup: asks only for City and Name (no manual lat/lon).
    fireEvent.click(within(areasPanel).getByRole('button', { name: 'Add area' }))
    const addAreaDialog = screen.getByRole('dialog')
    expect(within(addAreaDialog).getByRole('heading', { name: 'Add area' })).toBeTruthy()
    expect(within(addAreaDialog).queryByLabelText('Latitude')).toBeNull()
    expect(within(addAreaDialog).queryByLabelText('Longitude')).toBeNull()
    expect(within(addAreaDialog).queryByLabelText(/Area ID/)).toBeNull()

    fireEvent.click(within(addAreaDialog).getByRole('combobox', { name: 'City' }))
    fireEvent.click(within(addAreaDialog).getByRole('option', { name: /Peshawar/ }))
    fireEvent.change(within(addAreaDialog).getByLabelText('Name'), { target: { value: 'Gulbahar' } })
    fireEvent.click(within(addAreaDialog).getByRole('button', { name: 'Add area' }))

    await waitFor(() => {
      expect(createArea).toHaveBeenCalledWith({
        id: 'gulbahar',
        name: 'Gulbahar',
        latitude: 34.055,
        longitude: 71.56,
        riverName: 'Kabul River',
        city: 'Peshawar',
      })
    })
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    // Open Edit area popup for I-9 and close via Escape.
    const i9Row = (await within(areasPanel).findByRole('heading', { name: 'I-9' })).closest('li') as HTMLElement
    fireEvent.click(within(i9Row).getByRole('button', { name: 'Edit details' }))
    const editAreaDialog = screen.getByRole('dialog')
    expect(within(editAreaDialog).getByRole('heading', { name: 'Edit area' })).toBeTruthy()
    expect((within(editAreaDialog).getByLabelText('Name') as HTMLInputElement).value).toBe('I-9')
    expect((within(editAreaDialog).getByLabelText('River name') as HTMLInputElement).value).toBe('Nullah Lai')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()

    // Select a specific Area filter (F-10) -> Add shelter popup defaults Area to F-10.
    const filterBar = document.querySelector('.fw-admin-filter-bar') as HTMLElement
    fireEvent.click(within(filterBar).getByRole('combobox', { name: 'Area' }))
    fireEvent.click(within(filterBar).getByRole('option', { name: 'F-10' }))

    fireEvent.click(within(sheltersPanel).getByRole('button', { name: 'Add shelter' }))
    const addShelterDialog = screen.getByRole('dialog')
    expect(within(addShelterDialog).getByRole('heading', { name: 'Add shelter' })).toBeTruthy()
    expect(within(addShelterDialog).getByRole('combobox', { name: 'Area' }).textContent).toContain('F-10')
    fireEvent.click(within(addShelterDialog).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()

    // Open Edit shelter popup for F-10 Community Hall.
    const f10ShelterRow = within(sheltersPanel).getByRole('heading', { name: 'F-10 Community Hall' }).closest('li') as HTMLElement
    fireEvent.click(within(f10ShelterRow).getByRole('button', { name: 'Edit details' }))
    const editShelterDialog = screen.getByRole('dialog')
    expect(within(editShelterDialog).getByRole('heading', { name: 'Edit shelter' })).toBeTruthy()
    expect((within(editShelterDialog).getByLabelText('Name') as HTMLInputElement).value).toBe('F-10 Community Hall')
  })

  it('opens Create staff account in a popup and submits via api.createStaff', async () => {
    const createStaff = vi.spyOn(api, 'createStaff').mockResolvedValue({
      id: 'staff-1',
      username: 'responder1@floodwatch.pk',
      displayName: 'Responder One',
      role: 'RESPONDER',
      teamId: null,
    })

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    )

    await screen.findByRole('heading', { name: 'I-9' })
    fireEvent.click(screen.getByRole('button', { name: 'Staff accounts' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByLabelText('Email')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Create staff account' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Create staff account' })).toBeTruthy()

    fireEvent.change(within(dialog).getByLabelText('Email'), { target: { value: 'responder1@floodwatch.pk' } })
    fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'Responder One' } })
    fireEvent.change(within(dialog).getByLabelText('Password'), { target: { value: 'StrongPass123' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create staff account' }))

    await waitFor(() => {
      expect(createStaff).toHaveBeenCalledWith({
        email: 'responder1@floodwatch.pk',
        password: 'StrongPass123',
        displayName: 'Responder One',
        role: 'RESPONDER',
      })
    })
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })

  it('lists admins, coordinators, and responders in Staff accounts and deletes another admin or coordinator via popup', async () => {
    startSession({
      token: 'tok-admin1',
      expiresAt: '2099-01-01T00:00:00Z',
      username: 'admin1',
      displayName: 'Admin One',
      role: 'ADMIN',
    })
    const deleteStaff = vi.spyOn(api, 'deleteStaff').mockResolvedValue(undefined)

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    )

    await screen.findByRole('heading', { name: 'I-9' })
    fireEvent.click(screen.getByRole('button', { name: 'Staff accounts' }))

    const usersSection = screen.getByRole('region', { name: 'Staff accounts' })
    expect(within(usersSection).getByRole('heading', { name: 'Admin One' })).toBeTruthy()
    expect(within(usersSection).getByRole('heading', { name: 'Admin Two' })).toBeTruthy()
    expect(within(usersSection).getByRole('heading', { name: 'Coordinator One' })).toBeTruthy()
    expect(within(usersSection).getByRole('heading', { name: 'Responder One' })).toBeTruthy()

    const admin1Row = within(usersSection).getByRole('heading', { name: 'Admin One' }).closest('li') as HTMLElement
    expect(within(admin1Row).getByText(/Signed in/)).toBeTruthy()
    expect((within(admin1Row).getByRole('button', { name: 'Delete record' }) as HTMLButtonElement).disabled).toBe(true)

    const admin2Row = within(usersSection).getByRole('heading', { name: 'Admin Two' }).closest('li') as HTMLElement
    fireEvent.click(within(admin2Row).getByRole('button', { name: 'Delete record' }))

    const deleteAdminDialog = screen.getByRole('dialog')
    expect(within(deleteAdminDialog).getByRole('heading', { name: 'Delete staff account' })).toBeTruthy()
    fireEvent.click(within(deleteAdminDialog).getByRole('button', { name: 'Confirm deletion' }))

    await waitFor(() => {
      expect(deleteStaff).toHaveBeenCalledWith('user-admin2')
    })
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    const coordRow = within(usersSection).getByRole('heading', { name: 'Coordinator One' }).closest('li') as HTMLElement
    await waitFor(() => {
      expect((within(coordRow).getByRole('button', { name: 'Delete record' }) as HTMLButtonElement).disabled).toBe(false)
    })
    fireEvent.click(within(coordRow).getByRole('button', { name: 'Delete record' }))

    const deleteCoordDialog = screen.getByRole('dialog')
    fireEvent.click(within(deleteCoordDialog).getByRole('button', { name: 'Confirm deletion' }))

    await waitFor(() => {
      expect(deleteStaff).toHaveBeenCalledWith('user-coord1')
    })
  })
})
