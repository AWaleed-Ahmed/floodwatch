import { useEffect, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'
import { api, ApiError } from '../api/client'
import { areaLabel, groupAreas } from '../api/areaLabel'
import type { Area } from '../api/types'
import { alertableAreas, TERMS_VERSION } from '../lib/terms'
import { signOut, startSession, useAuth } from '../api/session'
import { closeAuthModal, useAuthModal, type AuthModalMode } from '../hooks/useAuthModal'
import { Banner } from './Banner'
import { SelectDropdown } from './SelectDropdown'

export function AuthModal() {
  const { open, mode: requestedMode } = useAuthModal()
  const { t } = useTranslation()
  const { session, expired, ready } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const [mode, setMode] = useState<AuthModalMode>(requestedMode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [areaId, setAreaId] = useState('')
  const [areas, setAreas] = useState<Area[] | null>(null)
  const [areasFailed, setAreasFailed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setMode(requestedMode)
    setError(null)
    setPassword('')
  }, [open, requestedMode])

  /* Sign-up asks for the resident's area to follow for alerts. */
  const needAreas = open && mode === 'signup' && areas === null && !areasFailed
  useEffect(() => {
    if (!needAreas) return
    let active = true
    api.areas().then(
      (list) => { if (active) setAreas(alertableAreas(list)) },
      () => { if (active) setAreasFailed(true) },
    )
    return () => { active = false }
  }, [needAreas])

  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') closeAuthModal()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  if (!open) return null

  function switchMode(next: AuthModalMode) {
    setMode(next)
    setError(null)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim() || !password) {
      setError('required')
      return
    }
    if (mode === 'signup' && password.length < 8) {
      setError('invalidInput')
      return
    }
    if (mode === 'signup' && !areaId) {
      setError('areaRequired')
      return
    }
    setError(null)
    setBusy(true)
    try {
      const response = mode === 'signup'
        ? await api.register({ email: email.trim(), password, displayName: displayName.trim(), areaId, termsVersion: TERMS_VERSION, acceptTerms: true })
        : await api.login({ email: email.trim(), password })
      startSession({
        token: response.token,
        expiresAt: response.expiresAt,
        username: response.user.username,
        displayName: response.user.displayName,
        role: response.user.role,
        teamId: response.user.teamId,
      })
      closeAuthModal()
      if (pathname === '/') navigate('/dashboard', { replace: true })
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409) setError('alreadyRegistered')
        else if (err.status === 401) setError('invalidCredentials')
        else if (err.status === 422) setError('areaUnavailable')
        else if (err.status === 400 && /terms of service/i.test(err.message)) setError('termsChanged')
        else if (err.status === 400) setError('invalidInput')
        else setError('unavailable')
      } else {
        setError('unavailable')
      }
    } finally {
      setBusy(false)
    }
  }

  async function handleSignOut() {
    setBusy(true)
    try {
      await signOut()
      closeAuthModal()
    } finally {
      setBusy(false)
    }
  }

  const title = !ready
    ? t('common.loading')
    : session
      ? t('auth.account')
      : mode === 'signup'
        ? t('auth.createAccount')
        : t('menu.login')

  return (
    <div className="fw-auth-backdrop" onClick={closeAuthModal}>
      <div
        className="fw-auth-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fw-auth-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="fw-auth-dialog-head">
          <h2 id="fw-auth-dialog-title">{title}</h2>
          <button
            type="button"
            className="fw-auth-close"
            onClick={closeAuthModal}
            aria-label={t('menu.close')}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {!ready && (
          <div className="fw-auth-profile">
            <p className="fw-help">{t('common.loading')}</p>
          </div>
        )}

        {ready && session && (
          <div className="fw-auth-profile">
            <p className="fw-auth-identity">
              <strong>{session.displayName}</strong>
              <span>{t(`auth.roles.${session.role}`)}</span>
            </p>
            <button type="button" className="fw-btn" onClick={handleSignOut} disabled={busy}>
              {t('auth.signOut')}
            </button>
          </div>
        )}

        {ready && !session && (
          <form className="fw-auth-form" onSubmit={submit}>
            <p className="fw-help">{t(mode === 'signup' ? 'auth.signupIntro' : 'auth.loginIntro')}</p>
            {expired && <Banner tone="info">{t('auth.expired')}</Banner>}
            {mode === 'signup' && (
              <div className="fw-field">
                <label htmlFor="fw-auth-name">{t('auth.displayName')}</label>
                <input
                  id="fw-auth-name"
                  type="text"
                  autoComplete="name"
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
            )}
            {mode === 'signup' && (
              <div className="fw-field">
                <label htmlFor="fw-auth-area">{t('auth.area')}</label>
                <SelectDropdown
                  id="fw-auth-area"
                  hideLabel
                  ariaLabel={t('auth.area')}
                  ariaDescribedBy="fw-auth-area-help"
                  value={areaId}
                  onChange={setAreaId}
                  disabled={!areas?.length}
                  searchable
                  searchPlaceholder={t('common.searchArea')}
                  emptyLabel={t('common.noMatchingAreas')}
                  placeholder={areas ? t('auth.chooseArea') : areasFailed ? t('auth.areasFailed') : t('common.loading')}
                  options={groupAreas(areas ?? [], t('atlas.defaultCity')).flatMap((group) =>
                    group.areas.map((area) => {
                      const label = areaLabel(area, t)
                      return {
                        value: area.id,
                        label,
                        group: group.city,
                        aliases: label === area.name ? undefined : [area.name],
                      }
                    }),
                  )}
                />
                <p id="fw-auth-area-help" className="fw-help">{t('auth.areaHelp')}</p>
              </div>
            )}
            <div className="fw-field">
              <label htmlFor="fw-auth-email">{t('auth.email')}</label>
              <input
                id="fw-auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus
              />
            </div>
            <div className="fw-field">
              <label htmlFor="fw-auth-password">{t('auth.password')}</label>
              <input
                id="fw-auth-password"
                type="password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                maxLength={72}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && <Banner tone="warn">{t(`auth.${error}`)}</Banner>}
            <button
              type="submit"
              className="fw-btn fw-btn-primary fw-auth-submit"
              disabled={busy}
              aria-describedby={mode === 'signup' ? 'fw-auth-terms' : undefined}
            >
              {busy ? t(mode === 'signup' ? 'auth.creatingAccount' : 'auth.signingIn') : t(mode === 'signup' ? 'auth.signUp' : 'menu.login')}
            </button>
            {mode === 'signup' && (
              <p id="fw-auth-terms" className="fw-help fw-auth-terms">
                <Trans
                  i18nKey="auth.termsAgreement"
                  components={{ terms: <a href="/terms" target="_blank" rel="noopener noreferrer" /> }}
                />
              </p>
            )}
            <button
              type="button"
              className="fw-auth-switch"
              onClick={() => switchMode(mode === 'signup' ? 'signin' : 'signup')}
            >
              {t(mode === 'signup' ? 'auth.haveAccount' : 'auth.needAccount')}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
