// Service Worker: App offline startbar machen. Daten (Supabase) werden nie zwischengespeichert.
// Bei jeder Änderung an der App VERSION erhöhen (und APP_VERSION in src/version.js), damit Geräte neu laden.
const VERSION = 'lrpg-7';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'src/styles.css', 'src/main.js', 'src/store.js', 'src/db.js',
  'src/logic.js', 'src/config.js', 'src/version.js', 'src/ui/common.js', 'src/ui/today.js', 'src/ui/inbox.js', 'src/ui/tasks.js',
  'src/ui/goals.js', 'src/ui/me.js', 'src/ui/sheets.js', 'src/speech.js', 'icons/icon-192.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  // cache: 'reload' = am Browser-Zwischenspeicher vorbei direkt vom Server holen
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.hostname.endsWith('supabase.co') || url.hostname.endsWith('supabase.in')) return;
  const own = url.origin === location.origin;
  if (!own && url.hostname !== 'esm.sh') return;
  // Eigene Dateien: immer beim Server nachfragen (no-cache), bei Funkloch aus dem Speicher
  const req = own ? fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(e.request);
  e.respondWith(
    req.then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: own }))
  );
});
