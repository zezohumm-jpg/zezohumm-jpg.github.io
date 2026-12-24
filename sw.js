// Service Worker: يخلّي الموقع يفتح دون اتصال بعد أول زيارة.
// صفحات وكود وبيانات: الشبكة أولاً (حتى لا تعلق نسخة قديمة بعد النشر) ثم الكاش عند انقطاع الاتصال.
// صور شرائح وصوت وخطوط ومكتبات Firebase المرقّمة: الكاش أولاً.
const VERSION = 'mq-v2';
const STATIC = `${VERSION}-static`, PAGES = `${VERSION}-pages`;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (!k.startsWith(VERSION)) await caches.delete(k);
    await self.clients.claim();
  })());
});

const isStatic = (u) => /\.(jpg|jpeg|png|webp|svg|mp3|woff2)$/i.test(u.pathname)
  || u.hostname === 'fonts.gstatic.com' || (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/'));

async function cacheFirst(req) {
  const c = await caches.open(STATIC);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') c.put(req, res.clone());
  return res;
}
// الآيفون ما يشغّل صوتاً من الكاش إلا برد جزئي (206)، فنحفظ الملف كاملاً ونقص منه الجزء المطلوب.
async function audioFirst(req) {
  const c = await caches.open(STATIC);
  let res = await c.match(req.url);
  if (!res) { res = await fetch(req.url); if (res.status !== 200) return res; await c.put(req.url, res.clone()); }
  const r = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!r) return res;
  const buf = await res.arrayBuffer(), from = +r[1], to = Math.min(r[2] ? +r[2] : Infinity, buf.byteLength - 1);
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${buf.byteLength}` } });
  return new Response(buf.slice(from, to + 1), { status: 206, headers: { 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes', 'Content-Length': String(to - from + 1), 'Content-Range': `bytes ${from}-${to}/${buf.byteLength}` } });
}
async function networkFirst(req) {
  const c = await caches.open(PAGES);
  try {
    const res = await fetch(req);
    if (res.ok) c.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === location.origin && u.pathname.endsWith('.mp3')) return e.respondWith(audioFirst(req));
  if (isStatic(u)) return e.respondWith(cacheFirst(req));
  if (u.pathname === '/version.json') return; // دائماً من الشبكة
  if (u.origin === location.origin) e.respondWith(networkFirst(req));
});
