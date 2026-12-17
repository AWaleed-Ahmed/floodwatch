import type { AlertRule, Allocation, Area, Dashboard, FloodAlert, Incident, IncidentReport, IncidentStatus, ResponseTeam, RiskAssessment, RiskLevel, Shelter, Subscription, Supply, SupportContact, Volunteer, ShelterFields } from './types'
import { endSession, getAccessToken } from './session'
import type { EmailPreferences, HelpRequestSubmission, HelpRequestSummary, ResponseProgress, StaffAccount } from './types'

const BASE = import.meta.env.VITE_API_BASE_URL?.trim() || '/api'

interface AuthUser {
  id: string
  username: string
  displayName: string
  role: 'RESIDENT' | 'RESPONDER' | 'COORDINATOR' | 'ADMIN'
  teamId: string | null
}

export interface AuthResponse {
  token: string
  expiresAt: string
  user: AuthUser
}

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/*
 * Persist only reference data. The API owns forecast freshness, shelter status can change,
 * and shelter query strings may include the visitor's coordinates.
 */
const CACHE_PREFIX = 'fw.api:'
const CACHEABLE_PATHS = new Set(['/areas', '/support'])

// Remove entries from builds that persisted every public GET, including coordinates.
function purgeRetiredCacheEntries() {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i)
      if (key?.startsWith(CACHE_PREFIX) && !CACHEABLE_PATHS.has(key.slice(CACHE_PREFIX.length))) {
        localStorage.removeItem(key)
      }
    }
  } catch { /* storage can be blocked */ }
}
purgeRetiredCacheEntries()
/** A saved response this new is used as it is, without asking the server again. */
const FRESH_MS = 60_000
/** With an older saved copy, wait this long for the server before showing the copy instead. */
const NETWORK_GRACE_MS = 2_500

interface CacheEntry<T> {
  /** When it was saved (ms since epoch). */
  t: number
  d: T
}

/** The saved copy of a public GET response, if there is one. */
export function readCached<T>(path: string): CacheEntry<T> | null {
  if (!CACHEABLE_PATHS.has(path)) return null
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + path)
    return raw ? (JSON.parse(raw) as CacheEntry<T>) : null
  } catch {
    return null
  }
}

function writeCached(path: string, data: unknown) {
  const value = JSON.stringify({ t: Date.now(), d: data })
  try {
    localStorage.setItem(CACHE_PREFIX + path, value)
  } catch {
    /* Storage is full: drop the oldest saved responses and try once more. */
    try {
      const saved: { key: string; t: number }[] = []
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)
        if (key?.startsWith(CACHE_PREFIX)) saved.push({ key, t: readCached(key.slice(CACHE_PREFIX.length))?.t ?? 0 })
      }
      saved.sort((a, b) => a.t - b.t).slice(0, Math.ceil(saved.length / 2)).forEach(({ key }) => localStorage.removeItem(key))
      localStorage.setItem(CACHE_PREFIX + path, value)
    } catch {
      /* private mode or still full: carry on without saving */
    }
  }
}

/** Forgets every saved response and request in flight (used between tests). */
export function clearApiCache() {
  inflight.clear()
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i)
      if (key?.startsWith(CACHE_PREFIX)) localStorage.removeItem(key)
    }
  } catch {
    /* ignore */
  }
}

const inflight = new Map<string, Promise<unknown>>()
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * Public GET with the saved copy as a safety net: a fresh copy is used straight away; an older one is
 * shown if the server has not answered within a moment (the answer still updates the copy for next
 * time); with no connection the copy is used at once. Identical requests in flight share one download.
 */
async function cachedGet<T>(path: string): Promise<T> {
  const saved = readCached<T>(path)
  if (saved && Date.now() - saved.t < FRESH_MS) return saved.d

  let network = inflight.get(path) as Promise<T> | undefined
  if (!network) {
    network = send<T>(path, 'GET', undefined, undefined).then((data) => {
      writeCached(path, data)
      return data
    })
    const settled = () => inflight.delete(path)
    network.then(settled, settled)
    inflight.set(path, network)
  }
  if (!saved) return network

  network.catch(() => undefined)
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return saved.d
  return Promise.race([network.catch(() => saved.d), wait(NETWORK_GRACE_MS).then(() => saved.d)])
}

export async function request<T>(
  path: string,
  { method = 'GET', body, authenticated = false }: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
    body?: unknown
    authenticated?: boolean
  } = {},
): Promise<T> {
  if (method === 'GET' && !authenticated && CACHEABLE_PATHS.has(path)) return cachedGet<T>(path)
  return send<T>(path, method, body, authenticated)
}

async function send<T>(
  path: string,
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  body: unknown,
  authenticated: boolean | undefined,
): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' })
  const token = authenticated ? await getAccessToken() : undefined
  if (authenticated && !token) throw new ApiError(401, 'Sign in required')
  if (token) headers.set('Authorization', 'Bearer ' + token)
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  const res = await fetch(BASE + path, { method, headers, body: JSON.stringify(body) })
  if (!res.ok) {
    if (res.status === 401 && token) endSession('expired')
    const body = await res.json().catch(() => ({}))
    throw new ApiError(res.status, body.error ?? res.statusText)
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

const get = request

export const api = {
  login: (body: { email: string; password: string }) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body }),
  /** Signing up accepts the Terms of Service: the form sends acceptTerms with the version it showed. */
  register: (body: { email: string; password: string; displayName: string; areaId: string; termsVersion: string; acceptTerms: true }) =>
    request<AuthResponse>('/auth/register', { method: 'POST', body }),
  emailPreferences: () => get<EmailPreferences>('/email/preferences', { authenticated: true }),
  setEmailPreferences: (enabled: boolean) =>
    request<EmailPreferences>('/email/preferences', { authenticated: true, method: 'PUT', body: { enabled } }),
  /** One-click unsubscribe from an alert email link; needs no login. */
  unsubscribeEmail: (token: string) =>
    request<void>(`/email/unsubscribe?token=${encodeURIComponent(token)}`, { method: 'POST' }),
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
  /** Cases assigned to the signed-in responder's own team, newest first. */
  myTeamIncidents: () => get<Incident[]>('/incidents/mine', { authenticated: true }),
  reportProgress: (id: string, version: number, progress: ResponseProgress) =>
    request<Incident>(`/incidents/${encodeURIComponent(id)}/progress`, {
      authenticated: true, method: 'PATCH', body: { version, progress },
    }),
  teams: () => get<ResponseTeam[]>('/teams', { authenticated: true }),
  reportIncident: (body: IncidentReport) => request<Incident>('/incidents', { authenticated: true, method: 'POST', body }),
  changeIncident: (id: string, version: number, status: IncidentStatus, teamId?: string) =>
    request<Incident>(`/incidents/${encodeURIComponent(id)}/status`, {
      authenticated: true, method: 'PATCH', body: { version, status, teamId },
    }),
  /** Shelters nearest first, optionally scoped to an area or city. */
  shelters: (areaId?: string, from?: { lat: number; lon: number }, city?: string) => {
    const query = new URLSearchParams()
    if (areaId) query.set('areaId', areaId)
    if (city) query.set('city', city)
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
  registerVolunteer: (body: { name: string; phone: string; skills: string[]; available: boolean }) =>
    request<Volunteer>('/volunteers/register', { authenticated: true, method: 'POST', body }),
  addTeam: (body: { name: string; memberCount: number }) =>
    request<ResponseTeam>('/teams', { authenticated: true, method: 'POST', body }),
  deleteTeam: (id: string) =>
    request<void>(`/teams/${encodeURIComponent(id)}`, { authenticated: true, method: 'DELETE' }),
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
  /** The subject and recipient count of the 7-day demo email; sends nothing. */
  previewDemoWeekEmail: (areaId: string) =>
    get<{ subject: string; recipients: number; skipped: number }>(`/admin/alerts/demo-week-email?areaId=${encodeURIComponent(areaId)}`, { authenticated: true }),
  /** Emails the next 7 days' flood warning to every account with email alerts on. */
  sendDemoWeekEmail: (areaId: string) =>
    request<{ sent: number; failed: number; skipped: number }>('/admin/alerts/demo-week-email', { authenticated: true, method: 'POST', body: { areaId } }),
  staffUsers: () => get<StaffAccount[]>('/admin/users', { authenticated: true }),
  createStaff: (body: { email: string; password: string; displayName: string; role: 'RESPONDER' | 'COORDINATOR'; teamId?: string }) =>
    request<{ id: string; username: string; displayName: string; role: 'RESPONDER' | 'COORDINATOR'; teamId: string | null }>(
      '/admin/users', { authenticated: true, method: 'POST', body },
    ),
  deleteStaff: (id: string) =>
    request<void>(`/admin/users/${encodeURIComponent(id)}`, { authenticated: true, method: 'DELETE' }),
}
