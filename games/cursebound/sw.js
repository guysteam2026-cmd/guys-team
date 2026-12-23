const CACHE = "cursebound-guys-107", FILES = ["engine/platform-protocol.mjs","engine/save-store.mjs","guys-cloud.js","guys-bridge.js","assets/arena-Dq1IJsLA.glb","assets/arena-lo-D0mpGLIC.glb","assets/clips-fHUHtLSY.glb","assets/farqa-FiOYuokn.glb","assets/farqa-lo-W7mv1KKh.glb","assets/garden-DgHADJDR.glb","assets/garden-light-DR5jnF8S.webp","assets/garden-lo-BRZyNp9m.glb","assets/garden-tile-dmihioZ8.webp","assets/ground-kEr6Jp2-.webp","assets/hibra-BeuCL6mQ.glb","assets/hibra-lo-Ll6n6Brt.glb","assets/icons-D-DIuSsJ.webp","assets/index-URhHm9mu.css","assets/index-mM9nACsS.js","assets/lantern-LsOxOEHL.woff2","assets/mawja-B83hFO-k.glb","assets/mawja-lo-DbbmPNsN.glb","assets/pieces-C1DVDLvw.glb","assets/props-RokQmlvt.glb","assets/props-lo-B4HVO_9G.glb","assets/ranna-C6_Qvmfn.glb","assets/ranna-lo-Cuw10ong.glb","assets/river-9JX9w-B7.glb","assets/river-light-mtulu4rq.webp","assets/river-lo-THGC9B9T.glb","assets/river-tile-CTn3fyhN.webp","assets/roofs-D_hFh_Li.glb","assets/roofs-light-oL4xjIpe.webp","assets/roofs-lo--ikDMrXY.glb","assets/roofs-tile-D3H8TrzS.webp","assets/sakhro-CMdtSMEo.glb","assets/sakhro-lo-A-nBKb6D.glb","assets/thillo-DgtPZXAF.glb","assets/thillo-lo-DIHoDJQw.glb","assets/tile-LDaVBjD9.webp","assets/workshop-Bd6XJqFg.glb","assets/workshop-light-ROcvvbLC.webp","assets/workshop-lo-BM1mU8x4.glb","assets/workshop-tile-BZephDpR.webp","assets/zawba-AtAJUGks.glb","assets/zawba-lo-DyJeL4dw.glb","icon-180.png","icon-192.png","icon-512.png","icon-maskable-512.png","index.html","manifest.webmanifest"];
const url = (f) => new URL(f, self.registration.scope).href, SHELL = () => url('index.html');
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map(async (f) => { const r = await fetch(new Request(url(f), { cache: 'reload' })); if (!r.ok) throw new Error(f); await c.put(url(f), r); }))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('cursebound-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
const page = async (req) => { // network first, 4 s at most, the whole body must arrive; only the cached game page may stand in
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 4000);
  try { const r = await fetch(req.url, { signal: stop.signal, cache: 'no-cache' }); if (r.status >= 500) throw new Error('server'); const b = await r.arrayBuffer(); return new Response(b, { status: r.status, headers: r.headers }); }
  catch { return (await caches.match(SHELL())) ?? Response.error(); } finally { clearTimeout(t); }
};
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), scope = new URL(self.registration.scope);
  if (e.request.method !== 'GET' || u.origin !== scope.origin || !u.pathname.startsWith(scope.pathname)) return;
  const f = u.pathname.slice(scope.pathname.length);
  if (e.request.mode === 'navigate') { if (f === '' || f === 'index.html') e.respondWith(page(e.request)); return; }
  if (FILES.includes(f)) e.respondWith(caches.open(CACHE).then((c) => c.match(url(f))).then((r) => r ?? fetch(e.request)));
});
