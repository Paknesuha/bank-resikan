// Service worker: tampilan aplikasi tetap terbuka saat jaringan putus. Selalu mendahulukan versi terbaru dari server.
// Data (/api/) tidak pernah disimpan di sini, jadi saldo yang tampil selalu berasal dari server.
const NAMA = 'bank-resikan-1';
const ISI = ['/', '/saldo', '/app.css', '/data.js', '/kartu.js', '/app.js', '/saldo.js', '/logo.js', '/pwa.js', '/jsQR.js', '/qrcode.js', '/ikon-192.png'];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(NAMA).then(c => c.addAll(ISI))); });
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== NAMA).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith((async () => {
    const c = await caches.open(NAMA);
    try {
      const r = await fetch(e.request);
      if (r.ok && ISI.includes(u.pathname)) e.waitUntil(c.put(u.pathname, r.clone()));
      if (r.status < 500) return r;
      return await c.match(u.pathname) || r;
    } catch (x) { const r = await c.match(u.pathname); if (r) return r; throw x; }
  })());
});
