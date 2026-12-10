/* eslint-disable no-restricted-globals */

self.addEventListener('push', (event) => {
  if (!event.data) return

  let payload = {}
  try {
    payload = event.data.json()
  } catch {
    payload = { notification: { title: 'FindIt AI Alert', body: event.data.text() } }
  }

  const title = payload.notification?.title || 'FindIt AI Update'
  const options = {
    body: payload.notification?.body || 'You have a new Lost & Found update.',
    icon: '/favicon.svg',
    data: payload.data || {},
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const itemId = event.notification.data?.itemId
  const targetUrl = itemId ? `/items/${itemId}` : '/dashboard'

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(targetUrl)
          return client.focus()
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl)
      }
      return undefined
    }),
  )
})
