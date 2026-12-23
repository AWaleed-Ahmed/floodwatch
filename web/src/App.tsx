import { lazy, Suspense, useDeferredValue, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Route, Routes, useLocation, useNavigationType } from 'react-router'
import { PageShell } from './components/PageShell'
import { RequireRole } from './components/RequireRole'
import { request } from './api/client'
import { useAuth } from './api/session'
import { AtlasHeader } from './components/AtlasHeader'
import { AtlasFooter } from './components/AtlasUtility'
import Background from './Landing/Background'
import Menu from './Landing/Component/Menu'
import HelpLine from './Landing/HelpLine'
import Hero from './Landing/Hero'
import PageTransition from './components/PageTransition'
import { useAlertNotifications } from './hooks/useAlertNotifications'
import { useTeamCases } from './hooks/useTeamCases'
import { whenIdle } from './Landing/whenIdle'
import { slowNetwork } from './lib/network'
import { loadAdmin, loadAlerts, loadDashboard, loadHelpRequest, loadIncidents, loadMyCases, loadNotFound, loadPractice, loadRelief, loadRisk, loadSafety, loadShelters, loadTerms, loadUnsubscribe, prefetchPage } from './pageLoaders'
import { AuthModal } from './components/AuthModal'
import { VolunteerRegisterModal } from './components/VolunteerRegisterModal'
import { closeVolunteerModal, useVolunteerModal } from './hooks/useVolunteerModal'

/** Each page loads in its own chunk, so the landing page never downloads the chart or map libraries. */
const DashboardPage = lazy(() => loadDashboard().then((m) => ({ default: m.DashboardPage })))
const AlertsPage = lazy(() => loadAlerts().then((m) => ({ default: m.AlertsPage })))
const HelpRequestPage = lazy(() => loadHelpRequest().then((m) => ({ default: m.HelpRequestPage })))
const IncidentsPage = lazy(() => loadIncidents().then((m) => ({ default: m.IncidentsPage })))
const MyCasesPage = lazy(() => loadMyCases().then((m) => ({ default: m.MyCasesPage })))
const PracticePage = lazy(() => loadPractice().then((m) => ({ default: m.PracticePage })))
const RiskPage = lazy(() => loadRisk().then((m) => ({ default: m.RiskPage })))
const ShelterMapPage = lazy(() => loadShelters().then((m) => ({ default: m.ShelterMapPage })))
const SafetyInfoPage = lazy(() => loadSafety().then((m) => ({ default: m.SafetyInfoPage })))
const ReliefPage = lazy(() => loadRelief().then((m) => ({ default: m.ReliefPage })))
const AdminPage = lazy(() => loadAdmin().then((m) => ({ default: m.AdminPage })))
const TermsPage = lazy(() => loadTerms().then((m) => ({ default: m.TermsPage })))
const UnsubscribePage = lazy(() => loadUnsubscribe().then((m) => ({ default: m.UnsubscribePage })))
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
    const hash = displayedLocation.hash.slice(1)
    const target = hash ? document.getElementById(hash) : null
    if (target) target.scrollIntoView()
    else window.scrollTo(0, 0)
    document.getElementById('atlas-main')?.focus({ preventScroll: true })
  }, [pathname, navigationType, displayedLocation.hash])

  /* Most visitors go to the dashboard next: on a good connection its code is fetched once the browser is idle. */
  useEffect(() => (slowNetwork() ? undefined : whenIdle(() => void prefetchPage('/dashboard'), 4000)), [])

  const { session } = useAuth()
  const volunteerModalOpen = useVolunteerModal()
  const notifications = useAlertNotifications()
  const teamCases = useTeamCases()
  const token = session?.token
  useEffect(() => {
    if (token) void request('/auth/me', { authenticated: true }).catch(() => {
      // The API client handles an invalid token. A network outage keeps the session.
    })
  }, [token])

  if (pathname === '/') {
    return (
      <div className="fw-landing">
        <Background>
          <Hero />
          <HelpLine />
        </Background>
        <Menu />
        <AuthModal />
        <VolunteerRegisterModal open={volunteerModalOpen} onClose={closeVolunteerModal} />
        <PageTransition />
      </div>
    )
  }

  return (
    <div className="atlas-site">
      <AtlasHeader teamCases={teamCases.activeCount} />
      {pending && <div className="atlas-route-progress" aria-hidden="true" />}
      <PageShell>
        <Suspense fallback={<RouteLoading />}>
          <div key={pathname} className="atlas-route-scene">
            <div className="atlas-route-veil" aria-hidden="true" />
            <Routes location={displayedLocation}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/shelters" element={<ShelterMapPage />} />
              <Route path="/safety" element={<SafetyInfoPage />} />
              <Route path="/risk" element={<RiskPage />} />
              <Route path="/alerts" element={<RequireRole roles={['RESIDENT', 'ADMIN']}><AlertsPage key={session?.token} notifications={notifications} /></RequireRole>} />
              <Route path="/request-help" element={<RequireRole roles={['RESIDENT']}><HelpRequestPage key={session?.token} /></RequireRole>} />
              <Route path="/my-cases" element={<RequireRole roles={['RESPONDER']}><MyCasesPage key={session?.token} team={teamCases} /></RequireRole>} />
              <Route path="/practice" element={<PracticePage />} />
              <Route path="/incidents" element={<RequireRole roles={['RESPONDER', 'COORDINATOR', 'ADMIN']}><IncidentsPage key={session?.token} /></RequireRole>} />
              <Route path="/relief" element={<RequireRole roles={['RESPONDER', 'COORDINATOR', 'ADMIN']}><ReliefPage key={session?.token} /></RequireRole>} />
              <Route path="/admin" element={<RequireRole roles={['ADMIN']}><AdminPage key={session?.token} /></RequireRole>} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/unsubscribe" element={<UnsubscribePage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </div>
        </Suspense>
      </PageShell>
      <AtlasFooter />
      <AuthModal />
      <VolunteerRegisterModal open={volunteerModalOpen} onClose={closeVolunteerModal} />
      <PageTransition />
    </div>
  )
}
