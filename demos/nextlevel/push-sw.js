// Notifications de Théo et Valentin (chargé par le service worker de l'appli).
self.addEventListener('push', (event) => {
  const d = event.data ? event.data.json() : {}
  event.waitUntil(self.registration.showNotification(d.title || 'NextLevel', { body: d.body || '', icon: '/pwa-192x192.png', badge: '/pwa-64x64.png', data: { url: d.url || '/' } }))
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(self.clients.openWindow(event.notification.data.url))
})
