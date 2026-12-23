/** Route components are loaded on demand. */
export const loadDashboard = () => import('./pages/DashboardPage')
export const loadAlerts = () => import('./pages/AlertsPage')
export const loadIncidents = () => import('./pages/IncidentsPage')
export const loadMyCases = () => import('./pages/MyCasesPage')
export const loadPractice = () => import('./pages/PracticePage')
export const loadHelpRequest = () => import('./pages/HelpRequestPage')
export const loadRelief = () => import('./pages/ReliefPage')
export const loadAdmin = () => import('./pages/AdminPage')
export const loadRisk = () => import('./pages/RiskPage')
export const loadShelters = () => import('./pages/ShelterMapPage')
export const loadSafety = () => import('./pages/SafetyInfoPage')
export const loadPlaceholder = () => import('./pages/PlaceholderPage')
export const loadNotFound = () => import('./pages/NotFoundPage')
export const loadTerms = () => import('./pages/TermsPage')
export const loadUnsubscribe = () => import('./pages/UnsubscribePage')

const BY_PATH: Record<string, () => Promise<unknown>> = {
  '/dashboard': loadDashboard,
  '/risk': loadRisk,
  '/shelters': loadShelters,
  '/safety': loadSafety,
  '/alerts': loadAlerts,
  '/request-help': loadHelpRequest,
  '/my-cases': loadMyCases,
  '/incidents': loadIncidents,
  '/relief': loadRelief,
  '/admin': loadAdmin,
  '/practice': loadPractice,
}

/** Start loading a page's code; resolves when it is ready (never rejects). */
export function prefetchPage(path: string): Promise<void> {
  const load = BY_PATH[path]
  return load ? load().then(() => undefined, () => undefined) : Promise.resolve()
}
