import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router'
import { ApiError, request } from '../api/client'
import { endSession, startSession, useAuth, type Role, type Session } from '../api/session'
import { AtlasArrow } from '../components/AtlasUtility'
import { Banner } from '../components/Banner'

const demoAccounts: { username: string; role: Role }[] = [
  { username: 'resident1', role: 'RESIDENT' },
  { username: 'resident2', role: 'RESIDENT' },
  { username: 'responder1', role: 'RESPONDER' },
  { username: 'coordinator1', role: 'COORDINATOR' },
  { username: 'admin1', role: 'ADMIN' },
]

const demoCredentialsUrl = 'https://github.com/AWaleed-Ahmed/floodwatch#demo-accounts'

export function LoginPage() {
  const { t } = useTranslation()
  const { session, expired } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const passwordInput = useRef<HTMLInputElement>(null)

  function chooseDemo(name: string) {
    if (name !== username) setPassword('')
    setUsername(name)
    setError(null)
    passwordInput.current?.focus()
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    if (!username.trim() || !password) {
      setError('required')
      return
    }
    if (new TextEncoder().encode(password).length > 72) {
      setError('invalidInput')
      return
    }
    setError(null)
    setPending(true)
    try {
      const next = await request<Session>('/auth/login', {
        method: 'POST',
        body: { username: username.trim(), password },
      })
      setPassword('')
      startSession(next)
      const from = location.state?.from
      if (from === '/alerts' || from === '/incidents' || from === '/relief' || from === '/admin' || from === '/request-help') {
        const search = location.state?.search
        navigate({ pathname: from, search: typeof search === 'string' && search.startsWith('?') ? search : '' }, { replace: true })
      }
    } catch (cause) {
      const status = cause instanceof ApiError ? cause.status : 0
      setError(status === 401 ? 'invalidCredentials' : status === 429 ? 'rateLimited' : status === 400 ? 'invalidInput' : 'unavailable')
    } finally {
      setPending(false)
    }
  }

  async function signOut() {
    if (pending) return
    setPending(true)
    try {
      await request<void>('/auth/logout', { method: 'POST', authenticated: true })
    } catch {
      // Local sign-out still ends the session when the server cannot be reached.
    } finally {
      endSession('logout')
      setPending(false)
    }
  }

  return (
    <div className="atlas-auth">
      <section className="atlas-auth-main" aria-labelledby="atlas-auth-title">
        <h1 id="atlas-auth-title">{t(session ? 'auth.account' : 'menu.login')}</h1>
        {session ? (
          <div className="atlas-auth-profile">
            <h2><bdi>{session.displayName}</bdi></h2>
            <p>{t(`auth.roles.${session.role}`)}</p>
            <Link to="/dashboard" className="atlas-auth-text-link">{t('nav.dashboard')} <AtlasArrow /></Link>
            <button className="atlas-primary" type="button" disabled={pending} onClick={() => void signOut()}>
              <span>{t('auth.signOut')}</span><span className="atlas-primary-icon"><AtlasArrow /></span>
            </button>
          </div>
        ) : (
          <>
            <p className="atlas-auth-intro">{t('auth.loginIntro')}</p>
            {expired && <Banner tone="info">{t('auth.expired')}</Banner>}
            <form onSubmit={signIn} className="atlas-auth-form" aria-busy={pending}>
              <label>
                <span>{t('auth.username')}</span>
                <input name="username" type="text" dir="ltr" autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={(event) => setUsername(event.target.value)} required disabled={pending} />
              </label>
              <label>
                <span>{t('auth.password')}</span>
                <input ref={passwordInput} name="password" type="password" dir="ltr" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required disabled={pending} />
              </label>
              {error && <Banner tone="error">{t(`auth.${error}`)}</Banner>}
              <button type="submit" className="atlas-primary" disabled={pending}>
                <span>{t(pending ? 'auth.signingIn' : 'menu.login')}</span>
                <span className="atlas-primary-icon"><AtlasArrow /></span>
              </button>
            </form>
          </>
        )}
      </section>
      {!session && (
        <section className="atlas-auth-demos" aria-labelledby="atlas-demo-title">
          <h2 id="atlas-demo-title">{t('auth.demoTitle')}</h2>
          <p>{t('auth.demoIntro')}</p>
          <ul className="atlas-demo-list">
            {demoAccounts.map(({ username: name, role }) => (
              <li key={name}>
                <button type="button" disabled={pending} aria-pressed={username === name} aria-label={t('auth.useDemo', { username: name, role: t(`auth.roles.${role}`) })} onClick={() => chooseDemo(name)}>
                  <bdi>{name}</bdi>
                  <span>{t(`auth.roles.${role}`)}</span>
                  <AtlasArrow />
                </button>
              </li>
            ))}
          </ul>
          <a className="atlas-auth-text-link" href={demoCredentialsUrl} target="_blank" rel="noreferrer">
            {t('auth.demoPasswords')} <AtlasArrow diagonal />
          </a>
        </section>
      )}
    </div>
  )
}
