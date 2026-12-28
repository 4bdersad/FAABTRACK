/* FAABTRACK : fonctionnement hors ligne. Ne répond que pour les fichiers de l’application : v3/ (version d’avant) et le reste du dossier passent par le réseau.
   __VERSION__ et __FILES__ sont remplis par tools/build.py. Ne touche jamais au journal (localStorage, IndexedDB). */
'use strict';
const VERSION = '__VERSION__', PREFIX = 'faabtrack-app-', CACHE = PREFIX + VERSION, HOME = new URL('./', self.registration.scope).href, FILES = __FILES__.map(f => new URL(f, HOME).href), KNOWN = new Set(FILES);
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'activer') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = e.request.url.split(/[?#]/)[0], file = url === HOME ? HOME + 'index.html' : url;
  if (!KNOWN.has(file)) return;   /* Supabase, Claude, GitHub, v3/ : jamais interceptés */
  e.respondWith(caches.open(CACHE).then(c => c.match(file)).then(r => r || fetch(e.request)));
});
