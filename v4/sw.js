/* Adresse de l'essai (v4/), remplacée par la racine : ce fichier retire son mode hors ligne. Ne touche ni au journal ni aux caches de la racine. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('faabtrack-4-')).map(k => caches.delete(k)))).then(() => self.registration.unregister())));
