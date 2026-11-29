/** Route components are loaded on demand. */
export const loadDashboard = () => import('./pages/DashboardPage')
export const loadRisk = () => import('./pages/RiskPage')
export const loadLogin = () => import('./pages/LoginPage')
export const loadShelters = () => import('./pages/ShelterMapPage')
export const loadSafety = () => import('./pages/SafetyInfoPage')
export const loadPlaceholder = () => import('./pages/PlaceholderPage')
export const loadNotFound = () => import('./pages/NotFoundPage')
