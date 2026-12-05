import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../api/client'
import { useAuth } from '../api/session'

const pollInterval = 60_000

export function useAlertNotifications() {
  const { t, i18n } = useTranslation()
  const { session } = useAuth()
  const eligible = session?.role === 'RESIDENT' || session?.role === 'ADMIN'
  const key = eligible ? 'floodwatch.alerts.' + session.username : null
  const supported = window.isSecureContext && 'Notification' in window && 'serviceWorker' in navigator
  const [choice, setChoice] = useState<{ key: string; enabled: boolean } | null>(null)
  const [permission, setPermission] = useState<NotificationPermission>(() => supported ? Notification.permission : 'default')
  const [failed, setFailed] = useState(false)
  const [prompting, setPrompting] = useState(false)
  let saved = false
  try { if (key) saved = localStorage.getItem(key) === 'on' } catch { /* session controls still work */ }
  const optedIn = !!key && (choice?.key === key ? choice.enabled : saved)
  const enabled = supported && optedIn && permission === 'granted'
  const token = session?.token

  useEffect(() => {
    if (!supported) return
    const refreshPermission = () => setPermission(Notification.permission)
    window.addEventListener('focus', refreshPermission)
    return () => window.removeEventListener('focus', refreshPermission)
  }, [supported])

  useEffect(() => {
    if (!enabled || !token) return
    let current = true
    let workerReady: Promise<ServiceWorkerRegistration> | undefined
    const startedAt = Date.now()
    const seen = new Set<string>()
    let timer: ReturnType<typeof setTimeout> | undefined
    async function poll() {
      try {
        workerReady ??= navigator.serviceWorker.register(import.meta.env.BASE_URL + (import.meta.env.PROD ? 'sw.js' : 'alerts-worker.js'))
          .then(() => navigator.serviceWorker.ready)
          .catch((error) => { workerReady = undefined; throw error })
        const [alerts, worker] = await Promise.all([api.alertInbox(), workerReady])
        if (!current) return
        for (const alert of alerts) {
          if (!current) return
          if (!seen.has(alert.id) && Date.parse(alert.createdAt) >= startedAt) {
            await worker.showNotification(t(alert.demo ? 'alerts.demoNotification' : 'alerts.notificationTitle'), {
              body: alert.message,
              tag: 'floodwatch-alert-' + alert.id,
              data: { url: import.meta.env.BASE_URL + 'alerts' },
            })
          }
          seen.add(alert.id)
        }
        if (current) setFailed(false)
      } catch {
        if (current) setFailed(true)
      } finally {
        if (current) timer = setTimeout(() => void poll(), pollInterval)
      }
    }
    void poll()
    return () => { current = false; clearTimeout(timer) }
  }, [enabled, token, t, i18n.language])

  function remember(enabled: boolean) {
    if (!key) return
    setChoice({ key, enabled })
    try { localStorage.setItem(key, enabled ? 'on' : 'off') } catch { /* keep the in-memory choice */ }
  }

  async function enable() {
    if (!supported || !key || prompting) return
    setPrompting(true)
    setFailed(false)
    try {
      const result = await Notification.requestPermission()
      setPermission(result)
      if (result === 'granted') remember(true)
    } catch {
      setFailed(true)
    } finally {
      setPrompting(false)
    }
  }

  function disable() {
    remember(false)
    setFailed(false)
  }

  return { supported, enabled, permission, failed, prompting, enable, disable }
}

export type AlertNotificationSettings = ReturnType<typeof useAlertNotifications>
