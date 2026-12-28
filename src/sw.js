/* FAABTRACK : fonctionnement hors ligne. Limité au dossier de cette version (scope) : l’ancienne version, à la racine, n’est pas concernée.
   __VERSION__ et __FILES__ sont remplis par tools/build.py. Ne touche jamais au journal (localStorage, IndexedDB). */
'use strict';
const VERSION = '__VERSION__', CACHE = 'faabtrack-4-' + VERSION, FILES = __FILES__, HOME = new URL('./', self.registration.scope).href;
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('faabtrack-4-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'activer') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(HOME)) return;   /* Supabase, Claude, GitHub : jamais interceptés */
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request.mode === 'navigate' ? HOME + 'index.html' : u.href.split(/[?#]/)[0])).then(r => r || fetch(e.request)));
});
