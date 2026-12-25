// Penyimpanan data. Satu dokumen per nasabah berisi seluruh riwayatnya (tx),
// jadi saldo selalu = jumlah riwayat dan tidak bisa berbeda dari catatannya.
// Dibuka sebagai artifact: database bersama. Dibuka sebagai berkas biasa: localStorage perangkat ini.
const HARGA_AWAL = [
  ['Botol plastik', 'plastik', 'kg', 3000], ['Plastik campur', 'plastik', 'kg', 1000],
  ['Kertas / buku', 'kertas', 'kg', 1500], ['Kardus', 'kertas', 'kg', 1800],
  ['Kaleng aluminium', 'kaleng', 'kg', 12000], ['Kaleng besi', 'kaleng', 'kg', 2000],
].map(([nama, cat, unit, harga]) => ({ nama, cat, unit, harga }));
const CONFIG_AWAL = { bank: 'bank-resikan', poin: 100, min: 5000, jenis: HARGA_AWAL };

class Pesan extends Error {} // galat yang teksnya aman ditampilkan ke petugas
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const saldo = m => m.tx.reduce((s, t) => t.x ? s : s + (t.k === 'in' ? t.r : -t.r), 0);
const tidur = ms => new Promise(r => setTimeout(r, ms));

// Aturan uang, dipakai kedua jenis penyimpanan.
function tambahTx(m, t, min) {
  if (m.tx.some(o => o.i === t.i)) return m.tx; // sudah tercatat: aman ditekan ulang
  if (!Number.isSafeInteger(t.r) || t.r <= 0) throw new Pesan('Jumlah harus lebih dari nol.');
  if (t.k === 'out') {
    if (t.r < min) throw new Pesan('Pencairan paling sedikit ' + rp(min) + '.');
    if (t.r > saldo(m)) throw new Pesan('Saldo tidak cukup. Saldo sekarang ' + rp(saldo(m)) + '.');
  }
  return [...m.tx, t];
}
function batalTx(m, id) {
  const tx = m.tx.map(t => t.i === id && !t.x ? { ...t, x: Date.now() } : t);
  if (saldo({ tx }) < 0) throw new Pesan('Tidak bisa dibatalkan: sebagian uang setoran ini sudah dicairkan.');
  return tx;
}

function simpanLokal() {
  const K = 'bank-sampah-v1'; // nama lama dipertahankan supaya data yang sudah ada tetap terbaca
  let d = { nasabah: {}, config: null };
  try { d = JSON.parse(localStorage.getItem(K)) || d; } catch {}
  let cb = () => {};
  const save = () => {
    try { localStorage.setItem(K, JSON.stringify(d)); } catch { throw new Pesan('Perangkat ini menolak menyimpan data.'); }
    kirim();
  };
  const kirim = () => cb({ nasabah: Object.entries(d.nasabah).map(([id, m]) => ({ ...m, id })), config: d.config, siap: true });
  addEventListener('storage', e => { if (e.key === K && e.newValue) { d = JSON.parse(e.newValue); kirim(); } });
  return {
    lokal: true,
    mulai(f) { cb = f; kirim(); },
    async baru(id, m) { if (d.nasabah[id]) throw new Pesan('Nomor sudah dipakai, coba lagi.'); d.nasabah[id] = m; save(); },
    async ubah(id, fn) {
      if (!d.nasabah[id]) throw new Pesan('Nasabah tidak ditemukan.');
      d.nasabah[id] = { ...d.nasabah[id], ...fn(structuredClone(d.nasabah[id])) }; save();
    },
    async hapus(id) { delete d.nasabah[id]; save(); },
    async config(c) { d.config = c; save(); },
  };
}

function simpanBersama(db, galat) {
  const holder = uid(), antre = {};
  const ulang = async f => { // gangguan sesaat: ulangi satu kali
    try { return await f(); } catch (e) {
      if (e.code !== 'unavailable') throw e;
      await tidur(500 + Math.random() * 700); return f();
    }
  };
  // Kunci singkat per nasabah: dua kasir tidak bisa mencairkan saldo yang sama bersamaan.
  const kunci = async (id, fn) => {
    const ref = db.doc('nasabah/' + id);
    let dapat = false;
    for (let n = 0; n < 14 && !dapat; n++) {
      dapat = (await ulang(() => ref.acquire({ holder, ttlMs: 10000 }))).acquired;
      if (!dapat) await tidur(1000);
    }
    if (!dapat) throw new Pesan('Nasabah ini sedang dilayani di perangkat lain. Coba beberapa detik lagi.');
    const s = await ulang(() => ref.get());
    return fn(ref, s.exists && s.data().nama ? structuredClone(s.data()) : null);
  };
  const giliran = (id, f) => (antre[id] = (antre[id] || Promise.resolve()).catch(() => {}).then(f));
  return {
    mulai(f) {
      const st = { nasabah: [], config: null, siap: false };
      const timer = setTimeout(() => galat('Data belum bisa dijangkau. Periksa koneksi internet; halaman akan mencoba terus.'), 10000);
      const mati = e => { clearTimeout(timer); galat('Sambungan ke data terputus. Tutup lalu buka lagi halaman ini.'); console.error(e); };
      db.collection('nasabah').onSnapshot(s => {
        st.nasabah = s.docs.map(x => ({ ...x.data(), id: x.id })).filter(m => m.nama && Array.isArray(m.tx));
        if (!s.metadata.fromCache || s.size) st.siap = true;
        if (!s.metadata.fromCache) { clearTimeout(timer); galat(''); }
        f({ ...st });
      }, mati);
      db.doc('config/utama').onSnapshot(s => { st.config = s.exists ? s.data() : null; f({ ...st }); }, mati);
    },
    baru: (id, m) => giliran(id, () => kunci(id, (ref, ada) => {
      if (ada) throw new Pesan('Nomor sudah dipakai, coba lagi.');
      return ulang(() => ref.set(m));
    })),
    ubah: (id, fn) => giliran(id, () => kunci(id, (ref, m) => {
      if (!m) throw new Pesan('Nasabah tidak ditemukan.');
      const patch = fn(m);
      return ulang(() => ref.update(patch));
    })),
    hapus: id => giliran(id, () => ulang(() => db.doc('nasabah/' + id).delete())),
    config: c => giliran('config', () => ulang(() => db.doc('config/utama').set(c))),
  };
}

async function api(jalur, metode = 'GET', isi) {
  const r = await fetch('api/' + jalur, { method: metode, headers: isi ? { 'Content-Type': 'application/json' } : {}, body: isi && JSON.stringify(isi) });
  const o = await r.json().catch(() => ({}));
  if (r.ok) return o;
  if (r.status === 401) location.reload();
  throw Object.assign(new Pesan(o.pesan || 'Server bermasalah. Coba lagi.'), { status: r.status });
}
// Server sendiri (server.js). Nomor versi mencegah dua kasir menimpa perubahan satu sama lain.
function simpanServer(galat) {
  let cb = () => {}, rev = 0;
  const muat = async () => {
    try { const d = await api('data?rev=' + rev); if (d.nasabah) { rev = d.rev; cb({ nasabah: d.nasabah, config: d.config, siap: true }); } galat(''); }
    catch { galat('Server belum bisa dijangkau. Periksa koneksi; halaman akan mencoba terus.'); }
  };
  const lalu = async p => { await p; await muat(); };
  return {
    server: true,
    async mulai(f) { cb = f; for (;;) { if (!document.hidden) await muat(); await tidur(3000); } },
    baru: (id, m) => lalu(api('nasabah/' + id, 'POST', m)),
    async ubah(id, fn) {
      for (let n = 0; ; n++) {
        const { v, data } = await api('nasabah/' + id);
        try { return await lalu(api('nasabah/' + id, 'PUT', { v, patch: fn(data) })); }
        catch (e) { if (e.status !== 409 || n > 4) throw e; }
      }
    },
    hapus: id => lalu(api('nasabah/' + id, 'DELETE')),
    config: c => lalu(api('config', 'PUT', c)),
    kodeBaru: id => lalu(api('nasabah/' + id + '/kode', 'POST', {})),
  };
}
