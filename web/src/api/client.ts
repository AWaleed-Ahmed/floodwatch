import type { AlertRule, Allocation, Area, Dashboard, FloodAlert, Incident, IncidentReport, IncidentStatus, ResponseTeam, RiskAssessment, RiskLevel, Shelter, Subscription, Supply, SupportContact, Volunteer, ShelterFields } from './types'
import { endSession, getSession } from './session'
import type { HelpRequestSubmission, HelpRequestSummary } from './types'

const BASE = import.meta.env.VITE_API_BASE_URL ?? (import.meta.env.DEV ? '/api' : 'http://localhost:8090/api')

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function request<T>(
  path: string,
  { method = 'GET', body, authenticated = false }: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
    body?: unknown
    authenticated?: boolean
  } = {},
): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' })
  const token = authenticated ? getSession()?.token : undefined
  if (authenticated && !token) throw new ApiError(401, 'Sign in required')
  if (token) headers.set('Authorization', 'Bearer ' + token)
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  const res = await fetch(BASE + path, { method, headers, body: JSON.stringify(body) })
  if (!res.ok) {
    if (res.status === 401 && token && getSession()?.token === token) endSession('expired')
    const body = await res.json().catch(() => ({}))
    throw new ApiError(res.status, body.error ?? res.statusText)
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

const get = request

export const api = {
  areas: () => get<Area[]>('/areas'),
  dashboard: (areaId: string) => get<Dashboard>(`/dashboard?areaId=${encodeURIComponent(areaId)}`),
  risk: (areaId: string) => get<RiskAssessment>(`/risk?areaId=${encodeURIComponent(areaId)}`),
  riskWeek: (areaId: string) => get<RiskAssessment[]>(`/risk/week?areaId=${encodeURIComponent(areaId)}`),
  subscriptions: () => get<Subscription[]>('/subscriptions/mine', { authenticated: true }),
  saveSubscription: (areaId: string, minLevel: RiskLevel) =>
    request<Subscription>('/subscriptions', { authenticated: true, method: 'POST', body: { areaId, minLevel } }),
  removeSubscription: (id: string) =>
    request<void>(`/subscriptions/${encodeURIComponent(id)}`, { authenticated: true, method: 'DELETE' }),
  alertInbox: () => get<FloodAlert[]>('/alerts/mine', { authenticated: true }),
  incidents: () => get<Incident[]>('/incidents', { authenticated: true }),
  teams: () => get<ResponseTeam[]>('/teams', { authenticated: true }),
  reportIncident: (body: IncidentReport) => request<Incident>('/incidents', { authenticated: true, method: 'POST', body }),
  changeIncident: (id: string, version: number, status: IncidentStatus, teamId?: string) =>
    request<Incident>(`/incidents/${encodeURIComponent(id)}/status`, {
      authenticated: true, method: 'PATCH', body: { version, status, teamId },
    }),
  /** Shelters nearest first: from the given point when sent, otherwise from the area centre. */
  shelters: (areaId?: string, from?: { lat: number; lon: number }) => {
    const query = new URLSearchParams()
    if (areaId) query.set('areaId', areaId)
    if (from) {
      query.set('lat', String(from.lat))
      query.set('lon', String(from.lon))
    }
    const text = query.toString()
    return get<Shelter[]>('/shelters' + (text ? '?' + text : ''))
  },
  support: () => get<SupportContact>('/support'),
  myHelpRequest: () => get<HelpRequestSummary | undefined>('/help-requests/mine', { authenticated: true }),
  requestHelp: (body: HelpRequestSubmission) =>
    request<HelpRequestSummary>('/help-requests', { authenticated: true, method: 'POST', body }),
  supplies: () => get<Supply[]>('/supplies', { authenticated: true }),
  addSupply: (body: Pick<Supply, 'item' | 'unit' | 'available'>) =>
    request<Supply>('/supplies', { authenticated: true, method: 'POST', body }),
  updateStock: ({ id, version }: Supply, available: number) =>
    request<Supply>(`/supplies/${encodeURIComponent(id)}`, { authenticated: true, method: 'PATCH', body: { available, version } }),
  deleteSupply: (id: string) =>
    request<void>(`/supplies/${encodeURIComponent(id)}`, { authenticated: true, method: 'DELETE' }),
  allocations: (incidentId?: string) => get<Allocation[]>(
    incidentId ? '/allocations?' + new URLSearchParams({ incidentId }) : '/allocations',
    { authenticated: true },
  ),
  reserveSupply: (body: Pick<Allocation, 'supplyId' | 'incidentId' | 'quantity'>) =>
    request<Allocation>('/allocations', { authenticated: true, method: 'POST', body }),
  deliverAllocation: (id: string) =>
    request<Allocation>(`/allocations/${encodeURIComponent(id)}/deliver`, { authenticated: true, method: 'PATCH' }),
  volunteers: () => get<Volunteer[]>('/volunteers', { authenticated: true }),
  addVolunteer: (body: Omit<Volunteer, 'id' | 'phone'> & { phone: string }) =>
    request<Volunteer>('/volunteers', { authenticated: true, method: 'POST', body }),
  createArea: (body: Area) => request<Area>('/admin/areas', { authenticated: true, method: 'POST', body }),
  updateArea: (id: string, body: Omit<Area, 'id'>) =>
    request<Area>(`/admin/areas/${encodeURIComponent(id)}`, { authenticated: true, method: 'PUT', body }),
  deleteArea: (id: string) =>
    request<void>(`/admin/areas/${encodeURIComponent(id)}`, { authenticated: true, method: 'DELETE' }),
  createShelter: (body: ShelterFields) =>
    request<Shelter>('/admin/shelters', { authenticated: true, method: 'POST', body }),
  updateShelter: (id: string, body: ShelterFields) =>
    request<Shelter>(`/admin/shelters/${encodeURIComponent(id)}`, { authenticated: true, method: 'PUT', body }),
  deleteShelter: (id: string) =>
    request<void>(`/admin/shelters/${encodeURIComponent(id)}`, { authenticated: true, method: 'DELETE' }),
  alertRules: () => get<AlertRule[]>('/admin/alert-rules', { authenticated: true }),
  saveAlertRule: (areaId: string, minLevel: RiskLevel, enabled: boolean) =>
    request<AlertRule>(`/admin/alert-rules/${encodeURIComponent(areaId)}`, { authenticated: true, method: 'PUT', body: { minLevel, enabled } }),
  sendDemoAlert: (areaId: string, level: RiskLevel) =>
    request<FloodAlert>('/admin/alerts/demo', { authenticated: true, method: 'POST', body: { areaId, level } }),
}
