import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { ApiError, api } from '../api/client'
import { areaLabel } from '../api/areaLabel'
import { useAuth } from '../api/session'
import type { FloodAlert, RiskLevel, Subscription } from '../api/types'
import { AreaPicker, SelectChevron } from '../components/AreaPicker'
import { AtlasArrow, SafetyLinks } from '../components/AtlasUtility'
import { Banner } from '../components/Banner'
import { useSelectedArea } from '../hooks/useSelectedArea'
import type { AlertNotificationSettings } from '../hooks/useAlertNotifications'

const levels: RiskLevel[] = ['LOW', 'MEDIUM', 'HIGH']
const pollInterval = 60_000
const maxReadAlerts = 350

type Collection<T> = { items: T[] | null; failed: boolean }
const initial = { items: null, failed: false }

function loadReadAlerts(key: string): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string').slice(-maxReadAlerts) : []
  } catch {
    return []
  }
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
  const existing = subscriptions.items?.find((item) => item.areaId === areaId)
  const level = threshold ?? existing?.minLevel ?? 'MEDIUM'
  const locale = i18n.language === 'ur' ? 'ur-PK' : 'en-PK'
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi' })
  const areaName = (id: string) => {
    const area = areas.find((item) => item.id === id)
    return area ? areaLabel(area, t) : id
  }
  const validArea = areaId !== null && areas.some((area) => area.id === areaId)
  const editingDisabled = subscriptions.items === null || subscriptions.failed || pending !== null || !validArea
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
      <header className="atlas-dashboard-heading">
        <div>
          <h1 className="atlas-dashboard-title">{t('nav.alerts')}</h1>
          <p className="atlas-alerts-intro">{t('alerts.intro')}</p>
        </div>
        <Link to={areaId ? '/risk?' + new URLSearchParams({ area: areaId }) : '/risk'} className="atlas-auth-text-link">{t('alerts.riskLink')} <AtlasArrow /></Link>
      </header>

      <div className="atlas-alert-grid">
        <section className="atlas-alert-subscriptions" aria-labelledby="subscriptions-title">
          <h2 id="subscriptions-title">{t('alerts.subscriptions')}</h2>
          <p>{t('alerts.subscriptionHelp')}</p>
          {areasError && <Banner tone="error">{t('risk.areasFailed')}</Banner>}
          {!areasLoading && !areasError && areas.length === 0 && <p>{t('risk.noAreas')}</p>}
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
            <ul className="atlas-alert-list">
              {subscriptions.items.map((item) => (
                <li key={item.id}>
                  <div>
                    <bdi>{areaName(item.areaId)}</bdi>
                    <small>{t('alerts.thresholdLabel', { level: t('risk.level.' + item.minLevel) })}</small>
                  </div>
                  <button type="button" className="atlas-alert-link-button" disabled={pending !== null} aria-label={t('alerts.unfollowArea', { area: areaName(item.areaId) })} onClick={() => void remove(item)}>
                    {t(pending === item.id ? 'alerts.removing' : 'alerts.unfollow')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="atlas-alert-inbox" aria-labelledby="inbox-title">
          <div className="atlas-alert-inbox-heading">
            <h2 id="inbox-title">{t('alerts.inbox')}</h2>
            <button type="button" className="atlas-alert-link-button" onClick={() => setInboxAttempt((value) => value + 1)}>{t('alerts.refresh')}</button>
          </div>
          <p>{t('alerts.inboxHelp')}</p>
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
          {inbox.failed && <Banner tone="error">{t(inbox.items ? 'alerts.refreshFailed' : 'alerts.inboxFailed')}</Banner>}
          {!inbox.items && !inbox.failed && <p className="atlas-alert-empty" role="status">{t('common.loading')}</p>}
          {inbox.items && inbox.items.length === 0 && <p className="atlas-alert-empty">{t('alerts.noAlerts')}</p>}
          {!!inbox.items?.length && (
            <ol className="atlas-alert-feed">
              {inbox.items.map((alert) => (
                <li key={alert.id}>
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
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
      <p className="atlas-dashboard-disclaimer">{t('common.disclaimer')}</p>
      <a href="https://ffd.pmd.gov.pk/" target="_blank" rel="noreferrer" className="atlas-auth-text-link">
        {t('risk.bulletins')} <AtlasArrow diagonal />
      </a>
      <SafetyLinks />
    </div>
  )
}
