/* Keeps a copy of the game on the phone, so it opens without a network. */
const V = 'stack-to-moon-b85b967a5e', FILES = ["./", "manifest.webmanifest", "font.css", "vendor/three.min.js", "faces.js", "sound.js", "toys.js", "world.js", "game.js", "ui.js", "web.js", "facefinder.js", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "audio/bear.mp3", "audio/boo.mp3", "audio/bunny.mp3", "audio/cheer.mp3", "audio/chick.mp3", "audio/crash.mp3", "audio/day.mp3", "audio/dino.mp3", "audio/elephant.mp3", "audio/fall.mp3", "audio/frog.mp3", "audio/giggle.mp3", "audio/giggle2.mp3", "audio/kiss.mp3", "audio/land.mp3", "audio/miss.mp3", "audio/night.mp3", "audio/note.mp3", "audio/pop.mp3", "audio/sheep.mp3", "audio/sneeze.mp3", "audio/yawn.mp3"];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('stack-to-moon-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
