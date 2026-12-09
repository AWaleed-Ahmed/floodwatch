import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { ApiError, api } from '../api/client'
import { areaLabel } from '../api/areaLabel'
import { useAuth } from '../api/session'
import type { EmailPreferences, FloodAlert, RiskLevel, Subscription } from '../api/types'
import { AreaPicker, SelectChevron } from '../components/AreaPicker'
import { AtlasArrow } from '../components/AtlasUtility'
import { Banner } from '../components/Banner'
import { useSelectedArea } from '../hooks/useSelectedArea'
import type { AlertNotificationSettings } from '../hooks/useAlertNotifications'
import { slowNetwork } from '../lib/network'

const levels: RiskLevel[] = ['LOW', 'MEDIUM', 'HIGH']
const pollInterval = 60_000
const maxReadAlerts = 350

type Collection<T> = { items: T[] | null; failed: boolean }
const initial = { items: null, failed: false }

function AlertIcon({ name }: { name: 'bell' | 'pin' | 'mail' | 'refresh' | 'warning' | 'info' | 'check' | 'trash' | 'shield' }) {
  const common = {
    viewBox: '0 0 24 24',
    width: 22,
    height: 22,
    'aria-hidden': true as const,
    focusable: false as const,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  }
  if (name === 'bell') return <svg {...common}><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0" /></svg>
  if (name === 'pin') return <svg {...common}><path d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z" /><circle cx="12" cy="9" r="2.2" /></svg>
  if (name === 'mail') return <svg {...common}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>
  if (name === 'refresh') return <svg {...common}><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.5 9a7 7 0 0 1 11.6-2.2L20 12M4 12l2.9 5.2A7 7 0 0 0 18.5 15" /></svg>
  if (name === 'warning') return <svg {...common}><path d="m12 3 10 18H2L12 3Z" /><path d="M12 9v5m0 3h.01" /></svg>
  if (name === 'info') return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" /></svg>
  if (name === 'check') return <svg {...common}><path d="m5 12 4.5 4.5L19 7" /></svg>
  if (name === 'trash') return <svg {...common}><path d="M4 7h16m-10 4v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" /></svg>
  return <svg {...common}><path d="M12 3 19 6v5.5c0 4.3-2.8 7.7-7 9.5-4.2-1.8-7-5.2-7-9.5V6l7-3Z" /><path d="m8.5 12 2.3 2.3 4.8-5" /></svg>
}

function loadReadAlerts(key: string): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string').slice(-maxReadAlerts) : []
  } catch {
    return []
  }
}

/** Turns flood alert emails to the sign-up address on or off; each email also has a one-click unsubscribe link. */
function EmailAlertsControl() {
  const { t } = useTranslation()
  const [prefs, setPrefs] = useState<EmailPreferences | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'saving' | 'failed'>('loading')

  useEffect(() => {
    let active = true
    api.emailPreferences().then(
      (value) => { if (active) { setPrefs(value); setState('ready') } },
      () => { if (active) setState('failed') },
    )
    return () => { active = false }
  }, [])

  async function toggle() {
    if (!prefs) return
    setState('saving')
    try {
      setPrefs(await api.setEmailPreferences(!prefs.enabled))
      setState('ready')
    } catch {
      setState('failed')
    }
  }

  return (
    <div className="atlas-alert-notifications atlas-alert-email">
      <p>{prefs ? t(prefs.enabled ? 'alerts.emailOn' : 'alerts.emailOff', { email: prefs.email }) : t('alerts.emailHelp')}</p>
      {prefs && (
        <button className="atlas-alert-link-button" type="button" disabled={state === 'saving'} onClick={() => void toggle()}>
          {t(prefs.enabled ? 'alerts.emailDisable' : 'alerts.emailEnable')}
        </button>
      )}
      {prefs && !prefs.enabled && <p>{t('alerts.emailEnableTerms')}</p>}
      {state === 'failed' && <p role="status">{t('alerts.emailFailed')}</p>}
    </div>
  )
}

export function AlertsPage({ notifications }: { notifications: AlertNotificationSettings }) {
  const { t, i18n } = useTranslation()
  const { session } = useAuth()
  const readKey = 'floodwatch.alerts.read.' + session?.username
  const [query] = useSearchParams()
  const { areas, areaId: savedArea, error: areasError, loading: areasLoading } = useSelectedArea()
  const [selectedArea, setSelectedArea] = useState<string | null>(null)
  const [threshold, setThreshold] = useState<RiskLevel | null>(null)
  const [subscriptions, setSubscriptions] = useState<Collection<Subscription>>(initial)
  const [inbox, setInbox] = useState<Collection<FloodAlert>>(initial)
  const [readAlerts, setReadAlerts] = useState(() => loadReadAlerts(readKey))
  const [subscriptionAttempt, setSubscriptionAttempt] = useState(0)
  const [inboxAttempt, setInboxAttempt] = useState(0)
  const [pending, setPending] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ key: string; error?: boolean; area?: string } | null>(null)

  const requestedArea = query.get('area')
  const areaId = selectedArea ?? (areas.some((area) => area.id === requestedArea) ? requestedArea : savedArea)
  const selectedAreaDetails = areas.find((area) => area.id === areaId)
  const existing = subscriptions.items?.find((item) => item.areaId === areaId)
  const level = threshold ?? existing?.minLevel ?? 'MEDIUM'
  const locale = i18n.language === 'ur' ? 'ur-PK' : 'en-PK'
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi' })
  const areaName = (id: string) => {
    const area = areas.find((item) => item.id === id)
    return area ? areaLabel(area, t) : id
  }
  const validArea = areaId !== null && areas.some((area) => area.id === areaId)
  const editingDisabled = subscriptions.items === null || subscriptions.failed || pending !== null || !validArea || Boolean(selectedAreaDetails?.experimental)
  const readIds = new Set(readAlerts)
  const unreadCount = inbox.items?.filter((alert) => !readIds.has(alert.id)).length ?? 0

  useEffect(() => {
    function syncReadAlerts(event: StorageEvent) {
      if (event.key === readKey || event.key === null) setReadAlerts(loadReadAlerts(readKey))
    }
    window.addEventListener('storage', syncReadAlerts)
    return () => window.removeEventListener('storage', syncReadAlerts)
  }, [readKey])

  function toggleRead(id: string) {
    const next = readIds.has(id) ? readAlerts.filter((item) => item !== id) : [...readAlerts, id].slice(-maxReadAlerts)
    setReadAlerts(next)
    try { localStorage.setItem(readKey, JSON.stringify(next)) } catch { /* Keep the current page state. */ }
  }

  useEffect(() => {
    let current = true
    void api.subscriptions().then((items) => {
      if (current) setSubscriptions({ items, failed: false })
    }).catch(() => {
      if (current) setSubscriptions((previous) => ({ ...previous, failed: true }))
    })
    return () => { current = false }
  }, [subscriptionAttempt])

  useEffect(() => {
    let current = true
    let timer: ReturnType<typeof setTimeout> | undefined
    async function refresh() {
      try {
        const items = await api.alertInbox()
        if (current) setInbox({ items, failed: false })
      } catch {
        if (current) setInbox((previous) => ({ ...previous, failed: true }))
      } finally {
        if (current) timer = setTimeout(() => void refresh(), pollInterval)
      }
    }
    void refresh()
    return () => { current = false; clearTimeout(timer) }
  }, [inboxAttempt])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (editingDisabled || areaId === null) return
    setFeedback(null)
    setPending('save')
    try {
      const next = await api.saveSubscription(areaId, level)
      setSubscriptions(({ items }) => ({
        items: existing ? (items ?? []).map((item) => item.areaId === areaId ? next : item) : [...(items ?? []), next],
        failed: false,
      }))
      setThreshold(null)
      setFeedback({ key: existing ? 'updated' : 'subscribed', area: areaName(areaId) })
      setInboxAttempt((value) => value + 1)
    } catch (error) {
      setFeedback({ key: error instanceof ApiError && error.status === 422 ? 'limit' : 'saveFailed', error: true })
    } finally {
      setPending(null)
    }
  }

  async function remove(item: Subscription) {
    if (pending) return
    setFeedback(null)
    setPending(item.id)
    try {
      await api.removeSubscription(item.id)
      setSubscriptions(({ items, failed }) => ({ items: (items ?? []).filter((entry) => entry.id !== item.id), failed }))
      setFeedback({ key: 'removed', area: areaName(item.areaId) })
      setInboxAttempt((value) => value + 1)
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        setSubscriptionAttempt((value) => value + 1)
        setInboxAttempt((value) => value + 1)
      }
      setFeedback({ key: 'removeFailed', error: true })
    } finally {
      setPending(null)
    }
  }

  return (
    <div className="atlas-alerts">
      <section className="fw-dash-hero fw-alerts-hero" aria-labelledby="alerts-title">
        {!slowNetwork() && (
          <img
            src="/images/risk-hero-v2.jpg"
            srcSet="/images/risk-hero-v2-720.jpg 720w, /images/risk-hero-v2.jpg 1376w"
            sizes="(max-width: 48rem) 100vw, 1280px"
            width={1376}
            height={768}
            alt=""
            decoding="async"
            className="fw-dash-hero-img"
          />
        )}
        <div className="fw-dash-hero-scrim" aria-hidden="true" />
        <div className="fw-dash-hero-content">
          <div className="fw-dash-hero-left">
            <span className="fw-hero-risk-pill" data-level={unreadCount > 0 ? 'MEDIUM' : 'LOW'}>
              <AlertIcon name="bell" />
              <span>{unreadCount > 0 ? t('alerts.unreadCount', { count: unreadCount }) : t('nav.alerts')}</span>
            </span>
            <h1 id="alerts-title" className="fw-dash-hero-title">{t('nav.alerts')}</h1>
            <p className="fw-dash-hero-location fw-page-hero-sub">{t('alerts.intro')}</p>
          </div>
          <Link to={areaId ? '/risk?' + new URLSearchParams({ area: areaId }) : '/risk'} className="fw-hero-action-btn">
            <span>{t('alerts.riskLink')}</span>
            <AtlasArrow />
          </Link>
        </div>
      </section>

      <div className="atlas-alert-grid">
        <section className="atlas-alert-subscriptions" aria-labelledby="subscriptions-title">
          <div className="atlas-alert-section-heading">
            <span className="atlas-alert-section-icon"><AlertIcon name="pin" /></span>
            <div>
              <h2 id="subscriptions-title">{t('alerts.subscriptions')}</h2>
              <p>{t('alerts.subscriptionHelp')}</p>
            </div>
            {!!subscriptions.items?.length && <a className="atlas-alert-manage" href="#alert-subscriptions-list">{t('alerts.manage')} <AtlasArrow /></a>}
          </div>
          {areasError && <Banner tone="error">{t('risk.areasFailed')}</Banner>}
          {!areasLoading && !areasError && areas.length === 0 && <p>{t('risk.noAreas')}</p>}
          {selectedAreaDetails?.experimental && <Banner tone="info">{t('location.experimentalAlertsUnavailable')}</Banner>}
          <form className="atlas-alert-form" onSubmit={save} aria-busy={pending === 'save'}>
            <fieldset disabled={pending !== null}>
              <AreaPicker areas={areas} areaId={validArea ? areaId : null} onChange={(id) => {
                setSelectedArea(id)
                setThreshold(null)
                setFeedback(null)
              }} />
              <label className="atlas-area-control">
                <span>{t('alerts.minimumLevel')}</span>
                <span className="atlas-select">
                  <select value={level} onChange={(event) => setThreshold(event.target.value as RiskLevel)}>
                    {levels.map((name) => <option key={name} value={name}>{t('risk.level.' + name)}</option>)}
                  </select>
                  <SelectChevron />
                </span>
              </label>
            </fieldset>
            <button type="submit" className="atlas-primary" disabled={editingDisabled || existing?.minLevel === level}>
              <span>{t(pending === 'save' ? 'alerts.saving' : existing ? 'alerts.update' : 'alerts.follow')}</span>
              <span className="atlas-primary-icon"><AtlasArrow /></span>
            </button>
          </form>
          {feedback && <Banner tone={feedback.error ? 'error' : 'info'}>{t('alerts.' + feedback.key, { area: feedback.area })}</Banner>}
          {subscriptions.failed && (
            <Banner tone="error">
              {t('alerts.subscriptionsFailed')}{' '}
              <button type="button" className="atlas-alert-link-button" onClick={() => setSubscriptionAttempt((value) => value + 1)}>{t('risk.retry')}</button>
            </Banner>
          )}
          {!subscriptions.items && !subscriptions.failed && <p role="status" className="atlas-alert-empty">{t('common.loading')}</p>}
          {subscriptions.items && subscriptions.items.length === 0 && <p className="atlas-alert-empty">{t('alerts.noSubscriptions')}</p>}
          {!!subscriptions.items?.length && (
            <ul className="atlas-alert-list" id="alert-subscriptions-list">
              {subscriptions.items.map((item) => (
                <li key={item.id}>
                  <div className="atlas-alert-subscription">
                    <span className="atlas-alert-subscription-icon"><AlertIcon name="check" /></span>
                    <div>
                      <bdi>{areaName(item.areaId)}</bdi>
                      <small>{t('alerts.thresholdLabel', { level: t('risk.level.' + item.minLevel) })}</small>
                    </div>
                  </div>
                  <button type="button" className="atlas-alert-remove" disabled={pending !== null} aria-label={t('alerts.unfollowArea', { area: areaName(item.areaId) })} onClick={() => void remove(item)}>
                    {pending === item.id ? t('alerts.removing') : <AlertIcon name="trash" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="atlas-alert-inbox" aria-labelledby="inbox-title">
          <div className="atlas-alert-inbox-heading">
            <div className="atlas-alert-section-heading">
              <span className="atlas-alert-section-icon"><AlertIcon name="mail" /></span>
              <div>
                <h2 id="inbox-title">{t('alerts.inbox')}</h2>
                <p>{t('alerts.inboxHelp')}</p>
              </div>
            </div>
            <button type="button" className="atlas-alert-refresh" onClick={() => setInboxAttempt((value) => value + 1)}>
              <AlertIcon name="refresh" />{t('alerts.refresh')}
            </button>
          </div>
          {!!inbox.items?.length && <p role="status" className="atlas-alert-unread-count">{t('alerts.unreadCount', { count: unreadCount })}</p>}
          <div className="atlas-alert-notifications">
            <p>{t('alerts.notificationHelp')}</p>
            {!notifications.supported ? <p>{t('alerts.notificationUnavailable')}</p>
              : notifications.permission === 'denied' ? <p>{t('alerts.notificationDenied')}</p>
              : <button className="atlas-alert-link-button" type="button" disabled={notifications.prompting}
                  onClick={() => notifications.enabled ? notifications.disable() : void notifications.enable()}>
                  {t(notifications.enabled ? 'alerts.disableNotifications' : 'alerts.enableNotifications')}
                </button>}
            {notifications.enabled && <p role="status">{t('alerts.notificationsOn')}</p>}
            {notifications.failed && <p role="status">{t('alerts.notificationFailed')}</p>}
          </div>
          <EmailAlertsControl />
          {inbox.failed && <Banner tone="error">{t(inbox.items ? 'alerts.refreshFailed' : 'alerts.inboxFailed')}</Banner>}
          {!inbox.items && !inbox.failed && <p className="atlas-alert-empty" role="status">{t('common.loading')}</p>}
          {inbox.items && inbox.items.length === 0 && <p className="atlas-alert-empty">{t('alerts.noAlerts')}</p>}
          {!!inbox.items?.length && (
            <ol className="atlas-alert-feed">
              {inbox.items.map((alert) => (
                <li key={alert.id}>
                  <div className="atlas-alert-feed-row">
                    <span className="atlas-alert-feed-icon" data-level={alert.level}>
                      <AlertIcon name={alert.level === 'HIGH' ? 'warning' : alert.level === 'MEDIUM' ? 'info' : 'check'} />
                    </span>
                    <div className="atlas-alert-feed-content">
                      <div className="atlas-alert-item-meta">
                        <strong><bdi>{areaName(alert.areaId)}</bdi></strong>
                        <span className="atlas-risk-mark" data-level={alert.level}>{t('risk.level.' + alert.level)}</span>
                        <time dateTime={alert.createdAt}>{dateFormat.format(new Date(alert.createdAt))} · <bdi>PKT</bdi></time>
                        {!readIds.has(alert.id) && <span className="atlas-alert-unread">{t('alerts.unread')}</span>}
                      </div>
                      {alert.demo && <p className="atlas-alert-demo">{t('alerts.demo')}</p>}
                      <p lang="en" dir="ltr">{alert.message}</p>
                      {alert.reason && alert.reason !== alert.message && (
                        <details><summary>{t('alerts.why')}</summary><p lang="en" dir="ltr">{alert.reason}</p></details>
                      )}
                      <button type="button" className="atlas-alert-link-button atlas-alert-read-action" onClick={() => toggleRead(alert.id)}>
                        {t(readIds.has(alert.id) ? 'alerts.markUnread' : 'alerts.markRead')}
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
      <aside className="atlas-alert-safety-note">
        <AlertIcon name="shield" />
        <p>{t('alerts.safetyReminder')}</p>
        <div>
          <Link to="/safety">{t('alerts.learnMore')} <AtlasArrow /></Link>
          <a href="https://ffd.pmd.gov.pk/" target="_blank" rel="noreferrer">{t('risk.bulletins')} <AtlasArrow diagonal /></a>
        </div>
      </aside>
      <p className="atlas-alert-disclaimer">{t('common.disclaimer')}</p>
    </div>
  )
}
