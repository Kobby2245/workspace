// Offline shell. Bump VERSION on every release.
const VERSION = 'ws-1';
const FILES = ['./', 'styles.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'js/theme.js', 'js/app.js', 'js/logic.js', 'js/store.js', 'js/config.js', 'js/sync.js', 'js/ui.js', 'js/actions.js', 'js/editor.js', 'js/focus.js', 'js/remind.js', 'js/capture.js',
  ...['today', 'calendar', 'journal', 'projects', 'library', 'graph', 'learning', 'goals', 'habits', 'insights', 'item', 'misc'].map(v => `js/views/${v}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('ws-') && x !== VERSION).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async c => (await c.match(e.request.mode === 'navigate' && !/\/tests\//.test(u.pathname) ? './' : e.request)) || fetch(e.request)));
});
self.addEventListener('notificationclick', e => { e.notification.close(); const url = new URL(e.notification.data?.url || '#/today', self.registration.scope).href; e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l[0] ? l[0].focus().then(w => w.navigate(url)) : self.clients.openWindow(url))); });
