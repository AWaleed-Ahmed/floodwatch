import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router'
import { api, ApiError } from '../api/client'
import { startSession, signOut, useAuth, type Role } from '../api/session'
import { AtlasArrow } from '../components/AtlasUtility'
import { Banner } from '../components/Banner'

const demoAccounts: { email: string; password: string; role: Role }[] = [
  { email: 'resident1@example.com', password: 'resident1-demo', role: 'RESIDENT' },
  { email: 'responder1@example.com', password: 'responder1-demo', role: 'RESPONDER' },
  { email: 'coordinator1@example.com', password: 'coordinator1-demo', role: 'COORDINATOR' },
  { email: 'admin1@example.com', password: 'admin1-demo', role: 'ADMIN' },
]

const demoCredentialsUrl = 'https://github.com/AWaleed-Ahmed/floodwatch#demo-accounts'

export function LoginPage() {
  const { t } = useTranslation()
  const { session, expired, ready } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  function chooseDemo(account: typeof demoAccounts[number]) {
    setMode('signin')
    setEmail(account.email)
    setPassword(account.password)
    setError(null)
    setNotice(null)
  }

  function continueToRequestedPage() {
    const from = location.state?.from
    if (from === '/alerts' || from === '/incidents' || from === '/relief' || from === '/admin' || from === '/request-help') {
      const search = location.state?.search
      navigate({ pathname: from, search: typeof search === 'string' && search.startsWith('?') ? search : '' }, { replace: true })
    }
    else
    {
      navigate('/dashboard', { replace: true })
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    if (!email.trim() || !password || (mode === 'signup' && !displayName.trim())) {
      setError('required')
      return
    }
    if (mode === 'signup' && (password.length < 8 || new TextEncoder().encode(password).length > 72)) {
      setError('invalidInput')
      return
    }
    setError(null)
    setNotice(null)
    setPending(true)
    try {
      const response = mode === 'signup'
        ? await api.register({
          email: email.trim().toLowerCase(),
          password,
          displayName: displayName.trim(),
        })
        : await api.login({
          email: email.trim().toLowerCase(),
          password,
        })
      setPassword('')
      startSession({
        token: response.token,
        expiresAt: response.expiresAt,
        username: response.user.username,
        displayName: response.user.displayName,
        role: response.user.role,
      })
      continueToRequestedPage()
    } catch (cause) {
      if (cause instanceof ApiError) {
        if (cause.status === 409) {
          setError('alreadyRegistered')
        } else if (cause.status === 401) {
          setError('invalidCredentials')
        } else if (cause.status === 400) {
          setError('invalidInput')
        } else {
          setError('unavailable')
        }
      } else {
        setError('unavailable')
      }
    } finally {
      setPending(false)
    }
  }

  async function leaveAccount() {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await signOut()
    } catch {
      setError('unavailable')
    } finally {
      setPending(false)
    }
  }

  if (!ready) return <p role="status" className="atlas-incident-note">{t('common.loading')}</p>

  return (
    <div className="atlas-auth">
      <section className="atlas-auth-main" aria-labelledby="atlas-auth-title">
        <h1 id="atlas-auth-title">{t(session ? 'auth.account' : mode === 'signup' ? 'auth.createAccount' : 'menu.login')}</h1>
        {session ? (
          <div className="atlas-auth-profile">
            <h2><bdi>{session.displayName}</bdi></h2>
            <p>{t(`auth.roles.${session.role}`)}</p>
            <Link to="/dashboard" className="atlas-auth-text-link">{t('nav.dashboard')} <AtlasArrow /></Link>
            {error && <Banner tone="error">{t(`auth.${error}`)}</Banner>}
            <button className="atlas-primary" type="button" disabled={pending} onClick={() => void leaveAccount()}>
              <span>{t('auth.signOut')}</span><span className="atlas-primary-icon"><AtlasArrow /></span>
            </button>
          </div>
        ) : (
          <>
            <p className="atlas-auth-intro">{t(mode === 'signup' ? 'auth.signupIntro' : 'auth.loginIntro')}</p>
            {expired && <Banner tone="info">{t('auth.expired')}</Banner>}
            {notice && <Banner tone="info">{t(`auth.${notice}`)}</Banner>}
            <form onSubmit={submit} className="atlas-auth-form" aria-busy={pending}>
              {mode === 'signup' && (
                <label>
                  <span>{t('auth.displayName')}</span>
                  <input name="displayName" type="text" autoComplete="name" maxLength={100} value={displayName} onChange={(event) => setDisplayName(event.target.value)} required disabled={pending} />
                </label>
              )}
              <label>
                <span>{t('auth.email')}</span>
                <input name="email" type="email" dir="ltr" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(event) => setEmail(event.target.value)} required disabled={pending} />
              </label>
              <label>
                <span>{t('auth.password')}</span>
                <input name="password" type="password" dir="ltr" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} minLength={mode === 'signup' ? 8 : undefined} value={password} onChange={(event) => setPassword(event.target.value)} required disabled={pending} />
              </label>
              {error && <Banner tone="error">{t(`auth.${error}`)}</Banner>}
              <button type="submit" className="atlas-primary" disabled={pending}>
                <span>{t(pending ? mode === 'signup' ? 'auth.creatingAccount' : 'auth.signingIn' : mode === 'signup' ? 'auth.signUp' : 'menu.login')}</span>
                <span className="atlas-primary-icon"><AtlasArrow /></span>
              </button>
            </form>
            <button type="button" className="atlas-auth-text-link" disabled={pending} onClick={() => {
              setMode(mode === 'signup' ? 'signin' : 'signup')
              setPassword('')
              setError(null)
              setNotice(null)
            }}>
              {t(mode === 'signup' ? 'auth.haveAccount' : 'auth.needAccount')}
            </button>
          </>
        )}
      </section>
      {!session && mode === 'signin' && (
        <section className="atlas-auth-demos" aria-labelledby="atlas-demo-title">
          <h2 id="atlas-demo-title">{t('auth.demoTitle')}</h2>
          <p>{t('auth.demoIntro')}</p>
          <ul className="atlas-demo-list">
            {demoAccounts.map((account) => (
              <li key={account.email}>
                <button type="button" disabled={pending} aria-pressed={email === account.email} aria-label={t('auth.useDemo', { username: account.email, role: t(`auth.roles.${account.role}`) })} onClick={() => chooseDemo(account)}>
                  <bdi>{account.email}</bdi>
                  <span>{t(`auth.roles.${account.role}`)}</span>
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
