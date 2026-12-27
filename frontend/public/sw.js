self.addEventListener('push', (event) => {
  let data = {}

  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = {
      title: 'Krikbuzz Live',
      body: event.data?.text() || 'A wicket has fallen!',
    }
  }

  const title = data.title || 'WICKET! - Krikbuzz Live'

  const options = {
    body: data.body || 'A wicket has fallen!',
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    data: {
      url: data.match_id
        ? `/?matchId=${encodeURIComponent(data.match_id)}`
        : '/',
    },
    tag: 'krikbuzz-wicket',
    renotify: true,
  }

  event.waitUntil(
    self.registration.showNotification(title, options)
  )
})


self.addEventListener('notificationclick', (event) => {
  event.notification.close()

  const url = event.notification.data?.url || '/'

  event.waitUntil(
    clients.matchAll({
      type: 'window',
      includeUncontrolled: true,
    }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          return client.focus()
        }
      }

      return clients.openWindow(url)
    })
  )
})