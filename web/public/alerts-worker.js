/* global self, clients */
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const path = event.notification.data?.url
  if (typeof path !== 'string') return
  const url = new URL(path, self.location.origin)
  if (url.origin !== self.location.origin) return

  event.waitUntil((async () => {
    const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true })
    const existing = windows.find((window) => window.url === url.href)
    if (existing) return existing.focus()
    return clients.openWindow(url.href)
  })())
})
