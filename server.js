// Server bank-resikan. Node 22.13+ tanpa paket tambahan. Lisensi MIT, lihat LICENSE.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
// Semua variabel ini boleh kosong: sandi dan alamat biasanya diisi lewat halaman setelan awal.
const { SANDI = '', PORT = 8080 } = process.env;
const berkas = n => path.join(__dirname, 'data', n);
const BERKAS_DATA = process.env.BERKAS_DATA || (!fs.existsSync(berkas('bank-resikan.db')) && fs.existsSync(berkas('bank-sampah.db')) ? berkas('bank-sampah.db') : berkas('bank-resikan.db')); // nama lama tetap dibaca
const rapiAlamat = s => String(s ?? '').trim().replace(/\/+$/, ''), ALAMAT = rapiAlamat(process.env.ALAMAT); // alamat publik, dipakai di QR kartu
if (SANDI && SANDI.length < 8) { console.error('SANDI di pengaturan.env kurang dari 8 huruf.'); process.exit(1); }
if (ALAMAT && !/^https?:\/\/[^/\s]+$/.test(ALAMAT)) { console.error('ALAMAT di pengaturan.env harus seperti https://bank.contoh.com'); process.exit(1); }

fs.mkdirSync(path.dirname(BERKAS_DATA), { recursive: true });
const db = new DatabaseSync(BERKAS_DATA);
db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS nasabah(id TEXT PRIMARY KEY, v INTEGER NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS config(id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ikon(nama TEXT PRIMARY KEY, data BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS sesi(token TEXT PRIMARY KEY, nama TEXT NOT NULL, sampai INTEGER NOT NULL, sandi TEXT NOT NULL);`);
const Q = {
  semua: db.prepare('SELECT * FROM nasabah'), satu: db.prepare('SELECT * FROM nasabah WHERE id=?'),
  baru: db.prepare('INSERT OR IGNORE INTO nasabah VALUES(?,1,?)'), ubah: db.prepare('UPDATE nasabah SET data=?, v=v+1 WHERE id=? AND v=?'),
  hapus: db.prepare('DELETE FROM nasabah WHERE id=? AND v=?'),
  cfg: db.prepare('SELECT data FROM config WHERE id=1'), setCfg: db.prepare('INSERT INTO config VALUES(1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data'),
  sesi: db.prepare('SELECT nama FROM sesi WHERE token=? AND sampai>? AND sandi=?'), setSesi: db.prepare('INSERT INTO sesi VALUES(?,?,?,?)'),
  meta: db.prepare('SELECT v FROM meta WHERE k=?'), setMeta: db.prepare('INSERT INTO meta VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v'),
  ikon: db.prepare('SELECT data FROM ikon WHERE nama=?'), setIkon: db.prepare('INSERT INTO ikon VALUES(?,?) ON CONFLICT(nama) DO UPDATE SET data=excluded.data'), hapusIkon: db.prepare('DELETE FROM ikon'),
  hapusSesi: db.prepare('DELETE FROM sesi WHERE token=? OR sampai<?'),
};
let rev = Date.now(); // naik setiap ada perubahan, supaya perangkat lain tahu kapan harus memuat ulang

const hash = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const sama = (a, b) => crypto.timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));
// Sandi: dari pengaturan.env bila diisi (juga jalan keluar saat lupa sandi), selain itu dari setelan awal (scrypt).
const acak = s => { const g = crypto.randomBytes(16); return g.toString('hex') + ':' + crypto.scryptSync(s, g, 32).toString('hex'); };
const tersimpan = () => Q.meta.get('sandi')?.v;
const perluAwal = () => !SANDI && !tersimpan();
function cocok(s) {
  if (typeof s !== 'string' || !s || s.length > 200) return false;
  if (SANDI) return sama(s, SANDI);
  const [g, x] = (tersimpan() || '').split(':'); return !!x && crypto.timingSafeEqual(Buffer.from(x, 'hex'), crypto.scryptSync(s, Buffer.from(g, 'hex'), 32));
}
const sidik = () => hash('bank-resikan:' + (SANDI || tersimpan())); // sandi diganti = semua sesi lama gugur
const sandiBaru = s => typeof s === 'string' && s.length >= 8 && s.length <= 200 ? s : salah('Sandi paling sedikit 8 huruf.');
const HURUF = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const kodeBaru = () => Array.from(crypto.randomBytes(8), b => HURUF[b % 32]).join('');
const saldo = tx => tx.reduce((s, t) => t.x ? s : s + (t.k === 'in' ? t.r : -t.r), 0);
class Tolak extends Error { constructor(kode, pesan) { super(pesan); this.kode = kode; } }
const salah = p => { throw new Tolak(400, p); };

const teks = (s, n) => typeof s === 'string' ? s.trim().slice(0, n) : '';
const bulat = (n, min) => Number.isSafeInteger(n) && n >= min ? n : salah('Angka tidak sah.');
function profil(p) {
  const d = { nama: teks(p.nama, 60), jenis: ['Individu', 'Sekolah', 'Umum'].includes(p.jenis) ? p.jenis : 'Umum', grup: teks(p.grup, 40), hp: teks(p.hp, 20) };
  return d.nama ? d : salah('Nama belum diisi.');
}
function txBersih(t, nama, waktu) {
  if (!t || !['in', 'out'].includes(t.k) || !/^[\w-]{4,40}$/.test(t.i)) salah('Transaksi tidak sah.');
  const o = { i: t.i, t: waktu ?? bulat(t.t, 1), k: t.k, r: bulat(t.r, 1) };
  if (nama) o.b = nama;
  if (t.k === 'in') {
    if (!Array.isArray(t.l) || !t.l.length || t.l.length > 60) salah('Setoran kosong.');
    o.l = t.l.map(l => ({ n: teks(l.n, 40), c: teks(l.c, 10), u: l.u === 'buah' ? 'buah' : 'kg', q: typeof l.q === 'number' && l.q > 0 && l.q <= 10000 ? l.q : salah('Berat tidak sah.'), r: bulat(l.r, 0) }));
    if (o.l.reduce((s, l) => s + l.r, 0) !== o.r) salah('Total setoran tidak cocok.');
  }
  return o;
}
// Riwayat lama tidak bisa diubah: hanya boleh ditandai batal, dan transaksi baru hanya ditambah di akhir.
function gabungTx(lama, baru, nama) {
  if (!Array.isArray(baru) || baru.length < lama.length) salah('Riwayat tidak boleh dikurangi.');
  const now = Date.now();
  const tx = baru.map((t, n) => {
    const o = lama[n]; if (!o) return txBersih(t, nama, now);
    if (t.i !== o.i) salah('Riwayat tidak boleh diubah.');
    return t.x && !o.x ? { ...o, x: now, xb: nama } : o;
  });
  if (new Set(tx.map(t => t.i)).size !== tx.length) salah('Transaksi ganda.');
  if (saldo(tx) < 0) salah('Saldo tidak cukup.');
  return tx;
}
function configBersih(c) {
  const j = Array.isArray(c.jenis) ? c.jenis.slice(0, 60).map(x => ({ nama: teks(x.nama, 40), cat: ['plastik', 'kertas', 'kaleng'].includes(x.cat) ? x.cat : 'lainnya', unit: x.unit === 'buah' ? 'buah' : 'kg', harga: bulat(x.harga, 1) })) : [];
  if (!teks(c.bank, 50) || !j.length || j.some(x => !x.nama)) salah('Pengaturan belum lengkap.');
  const alamat = rapiAlamat(c.alamat); if (alamat && !/^https?:\/\/[^/\s]{3,200}$/.test(alamat)) salah('Alamat internet harus seperti https://bank.example.com');
  return { bank: teks(c.bank, 50), alamat, min: bulat(c.min, 0), poin: bulat(c.poin, 1), jenis: j };
}

const IKON = { 192: 'ikon-192.png', 512: 'ikon-512.png', maskable: 'ikon-maskable.png', apel: 'ikon-apple.png' };
function ikonBersih(o) {
  return Object.entries(IKON).map(([k, n]) => {
    const b = Buffer.from(typeof o?.[k] === 'string' ? o[k] : '', 'base64');
    if (b.length < 60 || b.length > 1.5e6 || b.readUInt32BE(0) !== 0x89504e47) salah('Gambar logo tidak bisa dipakai. Coba gambar lain.');
    return [n, b];
  });
}
function sekaligus(f) { db.exec('BEGIN IMMEDIATE'); try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } }

/* ---------- pembatas tebakan ---------- */
const gagal = new Map();
setInterval(() => { for (const [k, g] of gagal) if (g.sampai < Date.now()) gagal.delete(k); }, 60000).unref();
// Server hanya mendengar di komputer ini, jadi header Cloudflare hanya bisa datang dari cloudflared.
const ip = req => req.headers['cf-connecting-ip'] || req.socket.remoteAddress;
function cekTebakan(k, maks) { const g = gagal.get(k); if (g && g.sampai > Date.now() && g.n >= maks) throw new Tolak(429, 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.'); }
function catatGagal(k) { const g = gagal.get(k); g && g.sampai > Date.now() ? g.n++ : gagal.set(k, { n: 1, sampai: Date.now() + 9e5 }); }

/* ---------- API ---------- */
const token = req => /(?:^|; )sesi=([\w-]{43})/.exec(req.headers.cookie || '')?.[1];
const petugas = req => { const t = token(req); return t ? Q.sesi.get(hash(t), Date.now(), sidik())?.nama : undefined; };
const https = req => req.headers['x-forwarded-proto'] === 'https';
const cookie = (req, v, umur) => `sesi=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${umur}${https(req) ? '; Secure' : ''}`;
const baca = id => { const r = Q.satu.get(id); if (!r) throw new Tolak(404, 'Nasabah tidak ditemukan.'); return { ...r, data: JSON.parse(r.data) }; };
// Benar hanya bila dibuka di komputer server itu sendiri, bukan lewat tunnel atau proxy.
const diServer = req => !req.headers['cf-connecting-ip'] && !req.headers['x-forwarded-for'] && /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host || '');
function bukaSesi(req, res, nama) {
  const t = crypto.randomBytes(32).toString('base64url'); Q.setSesi.run(hash(t), nama, Date.now() + 30 * 864e5, sidik());
  res.setHeader('Set-Cookie', cookie(req, t, 30 * 86400)); return { nama };
}
const cfg = () => { const r = Q.cfg.get(); return r ? JSON.parse(r.data) : null; };

async function isi(req) {
  if (!/^application\/json/.test(req.headers['content-type'] || '')) throw new Tolak(415, 'Format tidak dikenal.');
  let n = 0; const b = [];
  for await (const c of req) { if ((n += c.length) > 7e6) throw new Tolak(413, 'Data terlalu besar.'); b.push(c); }
  let o; try { o = JSON.parse(Buffer.concat(b)); } catch {}
  return o && typeof o === 'object' ? o : salah('Data tidak terbaca.');
}
async function api(req, res, url) {
  const p = url.pathname.slice(5), M = req.method, body = M === 'POST' || M === 'PUT' ? await isi(req) : null;
  if (p === 'saldo' && M === 'POST') { // satu-satunya data yang terbuka tanpa masuk: butuh nomor DAN kode kartu
    const k = 's' + ip(req); cekTebakan(k, 30);
    const r = Q.satu.get(String(body.id)), m = r && JSON.parse(r.data);
    if (!m || !sama(m.kunci, String(body.kode).toUpperCase())) { catatGagal(k); throw new Tolak(403, 'Nomor atau kode tidak cocok. Periksa kartu Anda.'); }
    return { nama: m.nama, id: r.id, jenis: m.jenis, grup: m.grup, saldo: saldo(m.tx), tx: m.tx.map(({ i, t, k, r, l, x }) => ({ i, t, k, r, l, x })), config: cfg() };
  }
  if (p === 'sesi' && M === 'GET') { const nama = petugas(req) || null; return { nama, bank: cfg()?.bank, awal: perluAwal(), diServer: perluAwal() && diServer(req), ...(nama && { alamat: ALAMAT, sandiBerkas: !!SANDI }) }; }
  if (p === 'awal' && M === 'POST') { // setelan awal: sekali saja, dan hanya dari komputer server
    if (!perluAwal()) throw new Tolak(403, 'Setelan awal sudah pernah dibuat. Silakan masuk.');
    if (!diServer(req)) throw new Tolak(403, 'Setelan awal hanya bisa dibuat di komputer server, lewat http://127.0.0.1:' + PORT);
    const nama = teks(body.nama, 40) || salah('Nama petugas belum diisi.'), c = configBersih(body.config || {}), s = acak(sandiBaru(body.sandi)), g = body.logo ? ikonBersih(body.logo) : [];
    sekaligus(() => { Q.setCfg.run(JSON.stringify(c)); g.forEach(x => Q.setIkon.run(...x)); Q.setMeta.run('sandi', s); });
    rev++; return bukaSesi(req, res, nama);
  }
  if (p === 'masuk' && M === 'POST') {
    const k = 'm' + ip(req), nama = teks(body.nama, 40); cekTebakan(k, 10);
    if (!nama) salah('Nama petugas belum diisi.');
    if (!cocok(body.sandi)) { catatGagal(k); throw new Tolak(403, 'Sandi salah.'); }
    return bukaSesi(req, res, nama);
  }
  const nama = petugas(req); if (!nama) throw new Tolak(401, 'Silakan masuk lagi.');
  if (p === 'keluar' && M === 'POST') { Q.hapusSesi.run(hash(token(req)), Date.now()); res.setHeader('Set-Cookie', cookie(req, '', 0)); return {}; }
  if (p === 'sandi' && M === 'POST') {
    const k = 'm' + ip(req); cekTebakan(k, 10); if (SANDI) salah('Sandi diatur di pengaturan.env, ubah di sana.');
    if (!cocok(body.lama)) { catatGagal(k); throw new Tolak(403, 'Sandi lama salah.'); }
    Q.setMeta.run('sandi', acak(sandiBaru(body.baru))); return bukaSesi(req, res, nama);
  }
  if (p === 'logo' && M === 'PUT') { const g = ikonBersih(body); sekaligus(() => g.forEach(x => Q.setIkon.run(...x))); return {}; }
  if (p === 'logo' && M === 'DELETE') { Q.hapusIkon.run(); return {}; }
  if (p === 'cadangan' && M === 'GET') { // salinan utuh database dalam satu berkas
    const f = path.join(path.dirname(BERKAS_DATA), 'cadangan-' + crypto.randomUUID() + '.tmp');
    try { db.prepare('VACUUM INTO ?').run(f); return fs.readFileSync(f); } finally { fs.rmSync(f, { force: true }); }
  }
  if (p === 'data' && M === 'GET') return url.searchParams.get('rev') === String(rev) ? { rev } : { rev, config: cfg(), nasabah: Q.semua.all().map(r => ({ ...JSON.parse(r.data), id: r.id })) };
  if (p === 'config' && M === 'PUT') { Q.setCfg.run(JSON.stringify(configBersih(body))); rev++; return {}; }
  const [, id, sub] = /^nasabah\/(\d{6})(\/kode)?$/.exec(p) || []; if (!id) throw new Tolak(404, 'Tidak ada.');
  const tulis = (r, d) => { if (!Q.ubah.run(JSON.stringify(d), id, r.v).changes) throw new Tolak(409, 'Data baru saja berubah.'); rev++; };
  if (sub) { if (M !== 'POST') throw new Tolak(405, 'Tidak ada.'); const r = baca(id); tulis(r, { ...r.data, kunci: kodeBaru() }); return {}; }
  if (M === 'GET') { const r = baca(id); return { v: r.v, data: r.data }; }
  if (M === 'POST') {
    const demo = body.demo === true, tx = demo && Array.isArray(body.tx) ? body.tx.map(t => txBersih(t)) : [];
    if (saldo(tx) < 0) salah('Saldo tidak cukup.');
    const m = { ...profil(body), tx, dibuat: Date.now(), kunci: kodeBaru(), ...(demo && { demo }) };
    if (!Q.baru.run(id, JSON.stringify(m)).changes) throw new Tolak(400, 'Nomor sudah dipakai, coba lagi.');
    rev++; return {};
  }
  if (M === 'PUT') {
    const r = baca(id), x = body.patch || {}; if (r.v !== body.v) throw new Tolak(409, 'Data baru saja berubah.');
    tulis(r, { ...r.data, ...('nama' in x ? profil(x) : {}), ...('tx' in x ? { tx: gabungTx(r.data.tx, x.tx, nama) } : {}) }); return {};
  }
  if (M === 'DELETE') {
    const r = baca(id); if (!r.data.demo && saldo(r.data.tx)) salah('Saldo belum nol.');
    if (!Q.hapus.run(id, r.v).changes) throw new Tolak(409, 'Data baru saja berubah.'); rev++; return {};
  }
  throw new Tolak(405, 'Tidak ada.');
}

/* ---------- berkas halaman ---------- */
const BERKAS = { '/': 'index.html', '/index.html': 'index.html', '/saldo': 'saldo.html', '/app.css': 'app.css', '/data.js': 'data.js', '/kartu.js': 'kartu.js', '/app.js': 'app.js', '/saldo.js': 'saldo.js',
  ...Object.fromEntries(['logo.js', 'pwa.js', 'sw.js', 'jsQR.js', 'qrcode.js', 'petugas.webmanifest', 'nasabah.webmanifest', 'ikon-192.png', 'ikon-512.png', 'ikon-maskable.png', 'ikon-apple.png'].map(f => ['/' + f, f])) };
const TIPE = { html: 'text/html', css: 'text/css', js: 'text/javascript', webmanifest: 'application/manifest+json', png: 'image/png' };
const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store'); const o = await api(req, res, url);
      if (Buffer.isBuffer(o)) { res.setHeader('Content-Type', 'application/octet-stream'); res.setHeader('Content-Disposition', `attachment; filename="cadangan-bank-resikan-${new Date().toISOString().slice(0, 10)}.db"`); return res.end(o); }
      res.setHeader('Content-Type', 'application/json; charset=utf-8'); return res.end(JSON.stringify(o));
    }
    const f = BERKAS[url.pathname]; if (!f || req.method !== 'GET') throw new Tolak(404, 'Halaman tidak ada.');
    res.setHeader('Content-Type', TIPE[f.split('.')[1]] + (f.endsWith('.png') ? '' : '; charset=utf-8')); res.setHeader('Cache-Control', 'no-cache'); res.end(f.startsWith('ikon-') && Q.ikon.get(f)?.data || fs.readFileSync(path.join(__dirname, f)));
  } catch (e) {
    if (!(e instanceof Tolak)) console.error(e);
    res.statusCode = e.kode || 500; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify({ pesan: e instanceof Tolak ? e.message : 'Server bermasalah. Coba lagi.' }));
  }
});
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} sudah dipakai. Mungkin Bank Sampah sudah berjalan di jendela lain.` : e); process.exit(1); });
server.listen(PORT, '127.0.0.1', () => {
  const lokal = 'http://127.0.0.1:' + PORT, a = ALAMAT || cfg()?.alamat;
  console.log(perluAwal() ? `bank-resikan berjalan. Buka ${lokal} di komputer ini untuk membuat setelan awal.\nJangan tutup jendela ini.`
    : `bank-resikan berjalan. Jangan tutup jendela ini.\n  Petugas : ${a || lokal}\n  Nasabah : ${a || lokal}/saldo`);
});
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { server.close(() => { db.close(); process.exit(0); }); server.closeAllConnections(); });
