// Each tab has its entire game in memory. Switch the offline set atomically
// for the next navigation without reloading a game in progress.
const scope = self.registration.scope;
const own = 'ugolyok:' + scope + ':';
const version = own + 'e2098130ce41ae5e';
const entry = new URL('index.html', scope).href;
const files = ['index.html', 'game.bin?v=6f2d1ee10aaae754', 'manifest.webmanifest',
               'icon-180.png', 'icon-192.png', 'icon-512.png'].map(s => new URL(s, scope).href);
self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(version);
        // Pages can briefly serve a mixture of old HTML and new media on deploy.
        // Keep the previous installation playable until the two hashes match.
        try{
            await cache.addAll(files.map(url=>new Request(url,{cache:url.includes('game.bin?')?'default':'reload'})));
            for(const [i,expected] of ['d1767ca640ea1a6d','6f2d1ee10aaae754'].entries()){
                const file=await cache.match(files[i]);
                const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
                const actual=Array.from(new Uint8Array(digest,0,8),n=>n.toString(16).padStart(2,'0')).join('');
                if(actual!==expected)throw Error('Release has changed, try again later');
            }
            await self.skipWaiting();
        }catch(error){
            await caches.delete(version);
            throw error;
        }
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
