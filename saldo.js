// Halaman nasabah: hanya membaca. Dibuka dari QR kartu (/saldo#nomor-kode) atau dengan mengetik nomor dan kode.
{
const isi = document.getElementById('isi'), K = 'bank-sampah-saldo';
const h = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const angka = (n, d = 2) => Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: d }), rp = n => 'Rp' + angka(n, 0);
const waktu = t => new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
const CAT = { plastik: 'Plastik', kertas: 'Kertas', kaleng: 'Kaleng', lainnya: 'Lainnya' }, cat = c => CAT[c] ? c : 'lainnya';
const ic = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const merek = n => `<p class="merek"><img class="logo" src="ikon-192.png" alt=""><span>${h(n)}</span></p>`;
let akses = null, terakhir = '', batas = 30, data = null;
const simpan = v => { try { v ? localStorage.setItem(K, JSON.stringify(v)) : localStorage.removeItem(K); return true; } catch { return false; } };
const urai = s => { const m = /(\d{6})-([A-Z0-9]{8})$/i.exec(s); return m && { id: m[1], kode: m[2].toUpperCase() }; };

function formulir(pesan = '', v = {}) {
  data = null; terakhir = '';
  isi.innerHTML = `<div class="band pintu"><div class="in">${merek('bank-resikan')}<h1>Lihat saldo Anda</h1><p class="soft">Pindai QR di kartu dengan kamera HP, atau ketik nomor dan kode yang tercetak di kartu.</p></div></div>
  <div class="in sec"><form class="form sempit"><label class="f">Nomor nasabah<input id="id" inputmode="numeric" autocomplete="off" placeholder="123 456" value="${h(v.id)}"></label>
  <label class="f">Kode kartu<input id="kode" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD 2345" value="${h(v.kode)}"></label><p class="err" role="alert">${h(pesan)}</p><button class="btn">Lihat saldo</button></form></div>`;
}
function gambar() {
  const d = data, c = d.config || {}, kg = {};
  d.tx.forEach(t => !t.x && t.k === 'in' && t.l.forEach(l => { if (l.u === 'kg') kg[cat(l.c)] = (kg[cat(l.c)] || 0) + l.q; }));
  const kol = Object.keys(CAT).filter(k => k !== 'lainnya' || kg[k]), maks = Math.max(0, ...kol.map(k => kg[k] || 0));
  let u = 1; for (let p = 1; maks / u > 6; p *= 10) for (const k of [1, 2, 5]) if (maks / u > 6) u = k * p;
  const min = c.min ?? 5000;
  isi.innerHTML = `<div class="band"><div class="in hero"><div class="find">${merek(c.bank || 'bank-resikan')}<h2>${h(d.nama)}</h2><p class="soft">${h(d.id.slice(0, 3) + ' ' + d.id.slice(3))}${d.grup ? ', ' + h(d.grup) : ''}</p>
  <p class="soft" style="margin-top:22px">Saldo</p><h1 class="big num">${rp(d.saldo)}</h1><p class="soft">${angka(d.saldo / (c.poin || 100), 1)} poin</p>
  <p style="margin-top:14px">${d.saldo > 0 && d.saldo >= min ? 'Bisa dicairkan di kasir. Bawa kartu Anda.' : 'Bisa dicairkan mulai ' + rp(min) + '.'}</p></div>
  <section class="pile"><h2>${maks ? 'Limbah yang Anda setor' : 'Belum ada setoran'}</h2><p class="soft small">${maks ? 'Satu bal mewakili ' + angka(u) + ' kg' : 'Tumpukan ini naik setiap Anda menyetor'}</p>
  <div class="cols">${kol.map(k => `<div class="col"><p class="lab"><b>${angka(kg[k], 1)} kg</b>${CAT[k]}</p>${kg[k] ? `<div class="bale ${k}"></div>`.repeat(Math.ceil(kg[k] / u)) : '<div class="bale kosong"></div>'}</div>`).join('')}</div></section></div></div>
  <div class="in split"><section class="sec"><h2>Riwayat</h2><div class="list">${[...d.tx].reverse().slice(0, batas).map(t => `<div class="item ${t.x ? 'void' : ''}"><span class="ava ${t.k === 'out' ? 'tarik' : cat(t.l[0]?.c)}">${ic(t.k === 'out' ? 'M12 4v15M6 13l6 6 6-6' : 'M12 5v14M5 12h14')}</span>
  <span><b>${h(t.k === 'out' ? 'Pencairan saldo' : t.l.map(l => `${l.n} ${angka(l.q)} ${l.u}`).join(', '))}</b><span class="soft">${waktu(t.t)}${t.x ? ', dibatalkan' : ''}</span></span><span class="num ${t.k === 'in' ? 'pos' : ''}">${t.k === 'in' ? '+' : '-'}${rp(t.r)}</span></div>`).join('') || '<p class="soft">Setoran pertama Anda akan muncul di sini.</p>'}</div>
  ${d.tx.length > batas ? '<p class="sec"><button class="btn alt" id="lagi">Tampilkan lebih banyak</button></p>' : ''}</section>
  <section class="sec"><h2>Harga limbah saat ini</h2><div class="list">${(c.jenis || []).map(j => `<div class="item"><span class="ava ${cat(j.cat)}">${h(j.nama[0]).toUpperCase()}</span><span><b>${h(j.nama)}</b></span><span class="num">${rp(j.harga)}<small class="soft">/${h(j.unit)}</small></span></div>`).join('') || '<p class="soft">Tanyakan harga ke petugas.</p>'}</div>
  <p class="sec"><button class="btn alt" id="keluar">Keluar dari HP ini</button></p>${PWA.html()}</section></div><p class="in soft small" id="ket" role="status"></p>`;
}
async function muat(awal) {
  const a = akses; if (!a) return;
  try {
    const r = await fetch('api/saldo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(a) }), o = await r.json();
    if (akses !== a) return;
    if (r.status === 403) { akses = null; simpan(null); return formulir(o.pesan, a); }
    if (!r.ok) throw new Error(o.pesan);
    if (awal && simpan(a)) history.replaceState(null, '', location.pathname); // kode tidak dibiarkan terlihat di alamat
    data = o; const s = JSON.stringify(o); if (s !== terakhir) { terakhir = s; gambar(); }
    const k = document.getElementById('ket'); if (k) k.textContent = 'Diperbarui ' + new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  } catch (e) {
    const putus = e instanceof TypeError || e instanceof SyntaxError, p = putus ? 'Belum tersambung ke bank sampah. Halaman ini mencoba lagi otomatis.' : e.message;
    if (data) document.getElementById('ket').textContent = p;
    else if (putus) isi.innerHTML = `<p class="wait">${p}</p>`;
    else formulir(p, a);
  }
}
isi.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, v = {};
  v.id = document.getElementById('id').value.replace(/\D/g, ''); v.kode = document.getElementById('kode').value.replace(/[^a-z0-9]/gi, '').toUpperCase();
  if (v.id.length !== 6 || v.kode.length !== 8) { f.querySelector('.err').textContent = 'Nomor terdiri dari 6 angka dan kode dari 8 huruf/angka.'; return; }
  akses = v; muat(true);
});
isi.addEventListener('click', e => {
  if (e.target.id === 'lagi') { batas += 60; gambar(); }
  if (e.target.id === 'keluar') { akses = null; simpan(null); formulir(); scrollTo(0, 0); }
});
function buka() {
  const dariQR = urai(location.hash); let s = null; try { s = JSON.parse(localStorage.getItem(K)); } catch {}
  akses = dariQR || s; akses ? muat(true) : formulir();
}
addEventListener('hashchange', () => { if (urai(location.hash)) { data = null; terakhir = ''; buka(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) muat(); });
setInterval(() => { if (!document.hidden) muat(); }, 20000);
addEventListener('online', () => muat());
addEventListener('pwa', () => data && gambar());
buka();
}
