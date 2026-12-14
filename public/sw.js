/* Avinox Calc service worker — network-first with cache fallback.
   Network-first keeps deploys fresh; the cache only serves when the
   network is unavailable (offline app shell).
   Bump CACHE whenever the shell changes: it is what purges the previous
   copy on the next activation, so a device that was left on an older
   deploy cannot keep serving it. */
const CACHE = 'avinox-calc-v25';
const ASSETS = [
    '/',
    '/index.html',
    '/styles.css',
    '/version.js',
    '/app.js',
    '/route-file.js',
    '/gpx-export.js',
    '/mode-waypoints.js',
    '/surface-osm.js',
    '/avinox-proto-parser.js',
    '/ride-energy.js',
    '/welcome',
    '/welcome.css',
    '/welcome.js',
    '/manifest.webmanifest',
    '/assets/logo-full.png',
    '/assets/logo-full-dark.png',
    '/assets/logo-mark.png',
    '/assets/logo-mark-dark.png',
    '/assets/favicon-512.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
        ).then(() => self.clients.claim())
    );
});

/* Web Share Target: the OS posts the shared files here. They go into the same
   IndexedDB store the app restores from (db `avinox`, store `files`), so the
   next page load imports them through the one parser, the one analysis and the
   one renderer - no second import path to keep in step. */
async function shareToIdb(formData) {
    const files = (formData.getAll('files') || []).filter((f) => f && typeof f.size === 'number' && f.size > 0);
    if (!files.length) throw new Error('no-files');
    const records = await Promise.all(files.map(async (f) => ({
        kind: /\.(gpx|kml)$/i.test(f.name) ? 'route' : 'ride',
        name: f.name,
        type: f.type || '',
        bytes: await f.arrayBuffer()
    })));
    const db = await new Promise((resolve, reject) => {
        /* No version on purpose: open whatever the app created, and create the
           same v1 store only when this is the very first visit. */
        const req = indexedDB.open('avinox');
        req.onupgradeneeded = () => {
            if (!req.result.objectStoreNames.contains('files')) req.result.createObjectStore('files', { keyPath: 'id' });
        };
        req.onerror = () => reject(req.error);
        req.onsuccess = () => resolve(req.result);
    });
    await new Promise((resolve, reject) => {
        const tx = db.transaction('files', 'readwrite');
        const store = tx.objectStore('files');
        records.forEach((r) => store.put({
            id: r.kind === 'route' ? 'route' : 'ride:' + r.name,
            kind: r.kind,
            name: r.name,
            type: r.type,
            bytes: r.bytes,
            savedAt: Date.now()
        }));
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
    });
    db.close();
}

self.addEventListener('fetch', (event) => {
    const shareUrl = new URL(event.request.url);
    if (event.request.method === 'POST' && shareUrl.origin === self.location.origin
        && shareUrl.pathname === '/share-target') {
        event.respondWith((async () => {
            try { await shareToIdb(await event.request.formData()); } catch (e) { /* the app still opens */ }
            return Response.redirect(new URL('/?shared=1', self.location.origin).href, 303);
        })());
        return;
    }
    if (event.request.method !== 'GET') return;
    event.respondWith(
        fetch(event.request)
            .then((response) => {
                if (response.ok && new URL(event.request.url).origin === self.location.origin) {
                    const copy = response.clone();
                    caches.open(CACHE).then((cache) => cache.put(event.request, copy));
                }
                return response;
            })
            .catch(() => caches.match(event.request).then((hit) => hit || caches.match('/')))
    );
});
