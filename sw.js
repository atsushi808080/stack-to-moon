/* Keeps a copy of the game on the phone, so it opens without a network. */
const V = 'stack-to-moon-1b94abaa29', FILES = ["./", "manifest.webmanifest", "font.css", "vendor/three.min.js", "faces.js", "sound.js", "toys.js", "world.js", "game.js", "ui.js", "sync.js", "web.js", "facefinder.js", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "audio/bear.mp3", "audio/boo.mp3", "audio/bunny.mp3", "audio/cheer.mp3", "audio/chick.mp3", "audio/crash.mp3", "audio/day.mp3", "audio/dino.mp3", "audio/elephant.mp3", "audio/fall.mp3", "audio/frog.mp3", "audio/giggle.mp3", "audio/giggle2.mp3", "audio/kiss.mp3", "audio/land.mp3", "audio/miss.mp3", "audio/night.mp3", "audio/note.mp3", "audio/pop.mp3", "audio/sheep.mp3", "audio/sneeze.mp3", "audio/yawn.mp3"];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(k => k.startsWith('stack-to-moon-') && k !== V);
  await Promise.all(old.map(k => caches.delete(k))); await self.clients.claim();
  /* pages from the first release cannot change over by themselves, so they are reloaded from here */
  if (old.includes('stack-to-moon-b85b967a5e')) for (const c of await self.clients.matchAll({ type: 'window' })) if (c.navigate) c.navigate(c.url).catch(() => { });
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
