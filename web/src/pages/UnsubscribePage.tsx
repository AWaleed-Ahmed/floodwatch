import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { api, ApiError } from '../api/client'

type State = 'working' | 'done' | 'invalid' | 'failed'

/**
 * Opened from the "Stop these emails" link in an alert email. It turns alert emails off straight away,
 * with no sign-in, using the signed token in the link.
 */
export function UnsubscribePage() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [state, setState] = useState<State>(token ? 'working' : 'invalid')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!token) return
    let active = true
    api.unsubscribeEmail(token).then(
      () => { if (active) setState('done') },
      (err) => { if (active) setState(err instanceof ApiError && err.status === 400 ? 'invalid' : 'failed') },
    )
    return () => { active = false }
  }, [token, attempt])

  return (
    <section className="atlas-unsubscribe max-w-2xl" aria-labelledby="unsubscribe-title">
      <h1 id="unsubscribe-title" className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-tight tracking-[-0.02em] text-ink-950 ur:leading-[1.8] ur:tracking-normal">
        {t('unsubscribe.title')}
      </h1>
      <p className="mt-4 text-lg text-ink-800" role="status">{t(`unsubscribe.${state}`)}</p>
      {state === 'failed' && (
        <button
          type="button"
          className="mt-4 inline-flex h-11 items-center rounded-full border border-ink-200 px-5 text-sm font-semibold text-ink-950"
          onClick={() => { setState('working'); setAttempt((n) => n + 1) }}
        >
          {t('unsubscribe.retry')}
        </button>
      )}
      {(state === 'done' || state === 'invalid') && <p className="mt-4 text-ink-800">{t('unsubscribe.manage')}</p>}
      <Link
        to="/alerts"
        className="mt-6 inline-flex h-11 items-center rounded-full bg-ink-950 px-5 text-sm font-semibold text-paper outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2"
      >
        {t('unsubscribe.toAlerts')}
      </Link>
    </section>
  )
}
