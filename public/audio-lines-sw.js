// Offline storage is opt-in and scoped to /audio-lines.html only. Built by build_lines.py.
const REVISION = "9d2a782c6263";
const CACHE = "kairos-twb-lines-9d2a782c6263-e833102c";
const FILES = [
  "/audio-lines.html",
  "/audio-lines/01-63-percent.m4a?v=7eec8142eb5e",
  "/audio-lines/02-how-kairos-works.m4a?v=219b9c1a82bf",
  "/audio-lines/03-church-communities.m4a?v=f04ca3bd43fc"
];
const COMPLETE = '/audio-lines/.complete?cache=' + CACHE;
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
const tell = (client, data) => client?.postMessage({ ...data, revision: REVISION });
let saving = null;
async function save(client) {
 try {
  const cache = await caches.open(CACHE);
  await cache.delete(COMPLETE);
  for (let i = 0; i < FILES.length; i++) {
   const response = await fetch(FILES[i], { cache: 'reload' });
   if (!response.ok || response.status !== 200) throw new Error('Download failed');
   await cache.put(FILES[i], response);
   tell(client, { type: 'progress', done: i + 1, total: FILES.length });
  }
  await cache.put(COMPLETE, new Response('complete'));
  for (const name of await caches.keys()) if (name.startsWith('kairos-twb-lines-') && name !== CACHE) await caches.delete(name);
  tell(client, { type: 'saved' });
 } catch {
  tell(client, { type: 'failed' });
 }
}
self.addEventListener('message', event => {
 if (event.data?.revision !== REVISION) return;
 if (event.data.type === 'save') {
  if (!saving) saving = save(event.source).finally(() => { saving = null; });
  event.waitUntil(saving);
 }
 if (event.data.type === 'status') event.waitUntil((async () => { const cache = await caches.open(CACHE); if (await cache.match(COMPLETE)) tell(event.source, { type: 'saved' }); })());
});
async function ranged(request, cached) {
 const range = request.headers.get('range');
 if (!range) return cached;
 const bytes = await cached.arrayBuffer(), size = bytes.byteLength;
 const match = /^bytes=(\d*)-(\d*)$/.exec(range);
 if (!match || (!match[1] && !match[2])) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
 const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
 const end = match[1] ? (match[2] ? Math.min(Number(match[2]), size - 1) : size - 1) : size - 1;
 if (start >= size || end < start) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
 const headers = new Headers(cached.headers);
 headers.set('Content-Range', `bytes ${start}-${end}/${size}`); headers.set('Content-Length', String(end - start + 1)); headers.set('Accept-Ranges', 'bytes');
 return new Response(bytes.slice(start, end + 1), { status: 206, statusText: 'Partial Content', headers });
}
self.addEventListener('fetch', event => {
 const url = new URL(event.request.url);
 if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
 if (url.pathname !== '/audio-lines.html' && !url.pathname.startsWith('/audio-lines/')) return;
 event.respondWith((async () => {
  const cache = await caches.open(CACHE);
  if (url.pathname === '/audio-lines.html') {
   try { return await fetch(event.request); } catch { const saved = await cache.match('/audio-lines.html'); if (saved) return saved; throw new Error('Page not saved'); }
  }
  const cached = await cache.match(url.pathname + url.search);
  return cached ? await ranged(event.request, cached) : fetch(event.request);
 })());
});
