// build.mjs prepends ASSETS (path to content hash) and STARTUP (paths needed to open the editors).
const scope = new URL(self.registration.scope);
const prefix = `echidnaml:${scope.pathname}:`;
const name = `${prefix}content`;
const assets = new Map(Object.entries(ASSETS).map(([path, hash]) => [new URL(path, scope).href, hash]));
// Entries are keyed by content, so a new version reuses every file that did not change.
const cacheKey = url => `${url}?content=${assets.get(url)}`;

async function download(url, options) {
    const response = await fetch(url, options);
    if (!response.ok) return { response, isCurrent: false };
    const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
    const hash = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    return { response, isCurrent: hash.startsWith(assets.get(url)) };
}

// The HTTP cache avoids repeated downloads, but it may still hold a file from another version.
async function downloadCurrent(url) {
    const result = await download(url);
    return result.isCurrent ? result : download(url, { cache: 'reload' });
}

self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(name);
        const urls = STARTUP.map(path => new URL(path, scope).href);
        for (let index = 0; index < urls.length; index += 8) {
            // Let the whole batch finish: a failed installation resumes from the files already stored.
            const results = await Promise.allSettled(urls.slice(index, index + 8).map(async url => {
                if (await cache.match(cacheKey(url))) return;
                const { response, isCurrent } = await downloadCurrent(url);
                if (!isCurrent) throw new Error(`Unexpected content for ${url}`);
                await cache.put(cacheKey(url), response);
            }));
            const failure = results.find(result => result.status === 'rejected');
            if (failure) throw failure.reason;
        }
    })());
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        for (const key of await caches.keys()) {
            if (key.startsWith(prefix) && key !== name) await caches.delete(key);
        }
        const cache = await caches.open(name);
        const current = new Set([...assets.keys()].map(cacheKey));
        for (const request of await cache.keys()) {
            if (!current.has(request.url)) await cache.delete(request);
        }
        await self.clients.claim();
    })());
});

async function reportUnavailable() {
    for (const client of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) {
        client.postMessage({ type: 'echidnaml:content-unavailable' });
    }
}

function offlinePage() {
    return new Response(`<!DOCTYPE html><meta charset="utf-8"><title>EchidnaML</title>
<body style="font-family:sans-serif;text-align:center;margin-top:20vh">
<p lang="es">Esta página necesita conexión a internet.</p>
<p lang="en">This page needs an internet connection.</p>`, {
        status: 503,
        headers: { 'Content-Type': 'text/html; charset=utf-8' }
    });
}

async function respond(event, url) {
    const cache = await caches.open(name);
    const cached = await cache.match(cacheKey(url));
    if (cached) return cached;
    let result;
    try {
        result = await downloadCurrent(url);
    } catch {
        event.waitUntil(reportUnavailable());
        return event.request.mode === 'navigate' ? offlinePage() : Response.error();
    }
    const { response, isCurrent } = result;
    if (isCurrent) {
        event.waitUntil(cache.put(cacheKey(url), response.clone()).catch(console.error));
    } else {
        // Another version was published. Never store its files next to the ones of this version.
        event.waitUntil(self.registration.update().catch(console.error));
    }
    return response;
}

self.addEventListener('fetch', event => {
    const url = new URL(event.request.url);
    if (event.request.method !== 'GET' || event.request.headers.has('range') || !url.href.startsWith(scope.href)) return;
    if (url.pathname.endsWith('/')) url.pathname += 'index.html';
    url.search = '';
    url.hash = '';
    if (assets.has(url.href)) event.respondWith(respond(event, url.href));
});
