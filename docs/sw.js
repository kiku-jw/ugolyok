// Cache one complete release for this path. Older tabs can finish their order
// before activation. Do not clear other Pages sites' caches on the same origin.
const scope = self.registration.scope;
const own = 'ugolyok:' + scope + ':';
const version = own + '49e879801aa5ce03';
const entry = new URL('index.html', scope).href;
const files = ['index.html', 'game.bin?v=82303862aba7388e', 'manifest.webmanifest',
               'icon-180.png', 'icon-192.png', 'icon-512.png'].map(s => new URL(s, scope).href);
self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(version);
        await cache.addAll(files.map(s => new Request(s, {
            cache:s.includes('game.bin?') ? 'default' : 'reload'
        })));
    })());
});
self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        for (const name of await caches.keys()) {
            if (name.startsWith(own) && name !== version) await caches.delete(name);
        }
        await self.clients.claim();
    })());
});
self.addEventListener('fetch', event => {
    const r = event.request;
    if (r.method !== 'GET' || !r.url.startsWith(scope)) return;
    const path = r.url.split('?')[0];
    const url = r.mode === 'navigate' && (path === scope || path === entry) ? entry : r.url;
    if (files.includes(url)) {
        event.respondWith(caches.open(version).then(cache => cache.match(url)).then(hit => hit || fetch(r)));
    }
});
