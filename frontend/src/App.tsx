import { lazy, Suspense, useDeferredValue, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Route, Routes, useLocation, useNavigationType } from 'react-router'
import { PageShell } from './components/PageShell'
import { RequireRole } from './components/RequireRole'
import { request } from './api/client'
import { useAuth } from './api/session'
import { AtlasHeader } from './components/AtlasHeader'
import { AtlasFooter } from './components/AtlasUtility'
import { RiverAtlas } from './Landing/RiverAtlas'
import { loadAlerts, loadDashboard, loadIncidents, loadLogin, loadNotFound, loadPlaceholder, loadRisk, loadSafety, loadShelters } from './pageLoaders'

/** Each page loads in its own chunk, so the landing page never downloads the chart or map libraries. */
const DashboardPage = lazy(() => loadDashboard().then((m) => ({ default: m.DashboardPage })))
const AlertsPage = lazy(() => loadAlerts().then((m) => ({ default: m.AlertsPage })))
const IncidentsPage = lazy(() => loadIncidents().then((m) => ({ default: m.IncidentsPage })))
const RiskPage = lazy(() => loadRisk().then((m) => ({ default: m.RiskPage })))
const LoginPage = lazy(() => loadLogin().then((m) => ({ default: m.LoginPage })))
const ShelterMapPage = lazy(() => loadShelters().then((m) => ({ default: m.ShelterMapPage })))
const SafetyInfoPage = lazy(() => loadSafety().then((m) => ({ default: m.SafetyInfoPage })))
const PlaceholderPage = lazy(() => loadPlaceholder().then((m) => ({ default: m.PlaceholderPage })))
const NotFoundPage = lazy(() => loadNotFound().then((m) => ({ default: m.NotFoundPage })))

function RouteLoading() {
  const { t } = useTranslation()
  return (
    <div className="atlas-route-loading" role="status">
      <span className="atlas-skeleton atlas-skeleton-title" aria-hidden="true" />
      {t('common.loading')}
    </div>
  )
}

export default function App() {
  const location = useLocation()
  const displayedLocation = useDeferredValue(location)
  const { pathname } = displayedLocation
  const pending = location !== displayedLocation
  const previousPath = useRef(pathname)
  const navigationType = useNavigationType()
  useEffect(() => {
    const changed = previousPath.current !== pathname
    previousPath.current = pathname
    if (!changed || navigationType === 'POP') return
    window.scrollTo(0, 0)
    document.getElementById('atlas-main')?.focus({ preventScroll: true })
  }, [pathname, navigationType])

  const { session } = useAuth()
  const token = session?.token
  useEffect(() => {
    if (token) void request('/auth/me', { authenticated: true }).catch(() => {
      // The API client handles an invalid token. A network outage keeps the session.
    })
  }, [token])

  return (
    <div className="atlas-site">
      <AtlasHeader />
      {pending && <div className="atlas-route-progress" aria-hidden="true" />}
      <PageShell>
        <Suspense fallback={<RouteLoading />}>
          <div key={pathname} className="atlas-route-scene">
            <div className="atlas-route-veil" aria-hidden="true" />
            <Routes location={displayedLocation}>
              <Route path="/" element={<RiverAtlas />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/shelters" element={<ShelterMapPage />} />
              <Route path="/safety" element={<SafetyInfoPage />} />
              <Route path="/risk" element={<RiskPage />} />
              <Route path="/alerts" element={<RequireRole roles={['RESIDENT', 'ADMIN']}><AlertsPage key={session?.token} /></RequireRole>} />
              <Route path="/incidents" element={<RequireRole roles={['RESPONDER', 'COORDINATOR', 'ADMIN']}><IncidentsPage key={session?.token} /></RequireRole>} />
              <Route path="/relief" element={<RequireRole roles={['RESPONDER', 'COORDINATOR', 'ADMIN']}><PlaceholderPage titleKey="nav.relief" useCase="UC-S1 · Feature 6" owner="Ehtisham" /></RequireRole>} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </div>
        </Suspense>
      </PageShell>
      <AtlasFooter />
    </div>
  )
}
