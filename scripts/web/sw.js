const scope = new URL(self.registration.scope);
const prefix = `echidnaml:${scope.pathname}:`;
const name = prefix + VERSION;
const assets = new Set(ASSETS.map(path => new URL(path, scope).href));

self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(name);
        const urls = [...assets];
        // Limit concurrent requests while caching the editor and Scratch media libraries.
        try {
            for (let index = 0; index < urls.length; index += 24) {
                await cache.addAll(urls.slice(index, index + 24).map(url => new Request(url, { cache: 'reload' })));
            }
        } catch (error) {
            await caches.delete(name);
            throw error;
        }
    })());
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        for (const key of await caches.keys()) {
            if (key.startsWith(prefix) && key !== name) await caches.delete(key);
        }
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', event => {
    const url = new URL(event.request.url);
    if (event.request.method !== 'GET' || !url.href.startsWith(scope.href)) return;
    if (url.pathname.endsWith('/')) url.pathname += 'index.html';
    url.search = '';
    if (!assets.has(url.href)) return;
    event.respondWith((async () => {
        const cache = await caches.open(name);
        return await cache.match(url.href) || fetch(event.request);
    })());
});
