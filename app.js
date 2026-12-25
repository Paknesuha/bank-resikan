{
const $ = s => document.querySelector(s), nav = $('#nav'), main = $('#main'), dlg = $('#dlg');
const h = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const angka = (n, d = 2) => Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: d });
window.rp = n => (n < 0 ? '-' : '') + 'Rp' + angka(Math.abs(n), 0);
window.nomor = id => id.slice(0, 3) + ' ' + id.slice(3);
const poin = n => angka(n / S.cfg.poin, 1) + ' poin';
const baca = v => { // "1,5" dan "1.5" sama-sama satu setengah
  const n = parseFloat(String(v).trim().replace(',', '.')); return Number.isFinite(n) && n > 0 ? Math.round(n * 1000) / 1000 : 0;
};
const bulat = v => parseInt(String(v).replace(/\D/g, ''), 10) || 0;
const CAT = { plastik: 'Plastik', kertas: 'Kertas', kaleng: 'Kaleng', lainnya: 'Lainnya' };
const cat = c => CAT[c] ? c : 'lainnya';
const JENIS = ['Individu', 'Sekolah', 'Umum'];
const tgl = t => new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
const jam = t => new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
const hariIni = () => new Date().setHours(0, 0, 0, 0);
const awalBulan = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
const I = {
  loket: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M7 12h10"/>', nasabah: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 0 1 0 8M19 15c2 1 3 3 3 6"/>',
  laporan: '<path d="M5 21V11M12 21V4M19 21v-7"/>', atur: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>', back: '<path d="M15 5l-7 7 7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', ok: '<path d="M5 13l5 5 9-11"/>',
  tarik: '<path d="M12 4v15M6 13l6 6 6-6"/>',
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

const S = { view: 'loket', id: null, q: '', saring: 'Semua', batas: 60, rentang: 'bulan', nasabah: [], cfg: CONFIG_AWAL, siap: false, galat: '', d: null };
let store, unduh = null, user = null, saya = null, kam = null;
const nas = id => S.nasabah.find(m => m.id === id);
const semuaTx = () => S.nasabah.flatMap(m => m.tx.map(t => ({ ...t, m }))).sort((a, b) => b.t - a.t);
const toast = s => { const t = $('#toast'); t.textContent = s; try { t.hidePopover(); t.showPopover(); } catch {} t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 4200); };
const salah = e => {
  console.error(e);
  return e instanceof Pesan ? e.message : e?.code === 'quota_exceeded' ? 'Penyimpanan penuh. Hapus nasabah yang sudah tidak aktif.'
    : e?.code === 'invalid_argument' ? 'Akun ini tidak punya izin mengubah data. Minta pemilik memberi akses Editor.' : 'Belum tersimpan. Periksa koneksi lalu tekan lagi.';
};

/* ---------- potongan tampilan ---------- */
const inisial = n => h(n.split(/\s+/).slice(0, 2).map(k => k[0]).join('').toUpperCase());
const warna = m => ({ Individu: 'kertas', Sekolah: 'plastik', Umum: 'kaleng' }[m.jenis] || 'lainnya');
const barisNasabah = m => `<button class="item" data-a="buka" data-v="${h(m.id)}"><span class="ava ${warna(m)}">${inisial(m.nama)}</span>
<span><b>${h(m.nama)}</b><span class="soft">${h(nomor(m.id))}${m.grup ? ', ' + h(m.grup) : ''}</span></span><span class="num">${rp(saldo(m))}</span></button>`;
const isiTx = t => t.k === 'out' ? 'Pencairan saldo' : t.l.map(l => `${l.n} ${angka(l.q)} ${l.u}`).join(', ');
const barisTx = (t, buku) => `<div class="item ${t.x ? 'void' : ''}"><span class="ava ${t.k === 'out' ? 'tarik' : cat(t.l[0]?.c)}">${ic(t.k === 'out' ? 'tarik' : 'plus')}</span>
<span><b>${h(buku ? isiTx(t) : t.m.nama)}</b><span class="soft">${buku ? tgl(t.t) + ', ' + jam(t.t) + (t.b ? `<span data-by="${h(t.b)}"></span>` : '') : h(isiTx(t)) + ', ' + (t.t >= hariIni() ? jam(t.t) : tgl(t.t))}${t.x ? ', dibatalkan' : ''}</span></span>
<span class="r"><span class="num ${t.k === 'in' ? 'pos' : ''}">${t.k === 'in' ? '+' : '-'}${rp(t.r)}</span>${buku && !t.x ? `<br><button class="link small" data-a="dlg" data-v="batal" data-x="${h(t.i)}">Batalkan</button>` : ''}</span></div>`;

function rekap(tx) {
  const r = { masuk: 0, keluar: 0, kg: {}, jenis: {}, orang: {} };
  tx.forEach(t => {
    if (t.x) return;
    if (t.k === 'out') { r.keluar += t.r; return; }
    r.masuk += t.r;
    const o = r.orang[t.m.id] ||= { m: t.m, r: 0 }; o.r += t.r;
    t.l.forEach(l => {
      if (l.u === 'kg') r.kg[cat(l.c)] = (r.kg[cat(l.c)] || 0) + l.q;
      const j = r.jenis[l.n + '|' + l.u] ||= { n: l.n, u: l.u, c: cat(l.c), q: 0, r: 0 }; j.q += l.q; j.r += l.r;
    });
  });
  return r;
}
function tumpukan() {
  const kg = rekap(semuaTx().filter(t => t.t >= awalBulan())).kg;
  const kol = Object.keys(CAT).filter(c => c !== 'lainnya' || kg[c]), maks = Math.max(0, ...kol.map(c => kg[c] || 0));
  let u = 1; for (let p = 1; maks / u > 6; p *= 10) for (const k of [1, 2, 5]) if (maks / u > 6) u = k * p;
  return `<h2>${maks ? 'Terkumpul bulan ini' : 'Belum ada limbah bulan ini'}</h2><p class="soft small">${maks ? `Satu bal mewakili ${angka(u)} kg` : 'Tumpukan ini naik setiap ada setoran'}</p>
  <div class="cols">${kol.map(c => { const q = kg[c] || 0, n = Math.ceil(q / u); return `<div class="col"><p class="lab"><b>${angka(q, 1)} kg</b>${CAT[c]}</p>${n ? `<div class="bale ${c}"></div>`.repeat(n) : '<div class="bale kosong"></div>'}</div>`; }).join('')}</div>`;
}
const cari = q => {
  q = q.trim().toLowerCase(); const d = /^[\d\s]+$/.test(q) ? q.replace(/\s/g, '') : '';
  return S.nasabah.filter(m => m.nama.toLowerCase().includes(q) || (m.grup || '').toLowerCase().includes(q) || (d && m.id.includes(d))).sort((a, b) => a.nama.localeCompare(b.nama, 'id', { numeric: true }));
};

/* ---------- halaman ---------- */
const P = {}; // bagian yang berubah saat data berubah, dipisah supaya isian yang sedang diketik tidak hilang
const bag = (n, tag = 'div', kls = '') => `<${tag} data-p="${n}" class="${kls}"></${tag}>`;
P.galat = () => S.galat ? `<p class="err sec">${h(S.galat)}</p>` : store?.lokal ? '<p class="soft small" style="padding-top:14px">Data hanya tersimpan di peramban perangkat ini.</p>' : '';
P.hits = () => {
  if (!S.q.trim()) return '';
  const l = cari(S.q);
  return `<div class="hits">${l.slice(0, 6).map(barisNasabah).join('') || `<p>Tidak ada nasabah "${h(S.q)}". <button class="link" data-a="dlg" data-v="nasabah">Daftarkan</button></p>`}</div>`;
};
P.pile = tumpukan;
P.fakta = () => {
  const r = rekap(semuaTx().filter(t => t.t >= hariIni()));
  return `<dl class="in"><div><dt>Setoran hari ini</dt><dd>${rp(r.masuk)}</dd></div><div><dt>Dicairkan hari ini</dt><dd>${rp(r.keluar)}</dd></div><div><dt>Saldo semua nasabah</dt><dd>${rp(S.nasabah.reduce((s, m) => s + saldo(m), 0))}</dd></div></dl>`;
};
P.akhir = () => S.nasabah.length ? `<h2>Transaksi terakhir</h2><div class="list">${semuaTx().slice(0, 12).map(t => barisTx(t)).join('') || '<p class="soft">Belum ada transaksi. Cari nasabah di atas untuk mencatat setoran pertama.</p>'}</div>`
  : `<div class="start"><h2>Mulai dengan mendaftarkan nasabah</h2><p>Setiap nasabah mendapat nomor dan kartu QR. Setelah itu cukup pindai kartunya untuk setor atau mencairkan saldo.</p>
  <div class="row"><button class="btn" data-a="dlg" data-v="nasabah">Daftarkan nasabah</button><button class="btn alt" data-a="contoh">Coba dengan data contoh</button></div></div>`;
P.daftar = () => {
  const l = cari(S.q).filter(m => S.saring === 'Semua' || m.jenis === S.saring);
  return `<div class="head"><p class="soft">${l.length} nasabah, saldo ${rp(l.reduce((s, m) => s + saldo(m), 0))}</p>${l.length ? '<button class="link" data-a="pdf">Unduh kartu untuk dicetak</button>' : ''}</div>
  <div class="list" id="daftar">${l.slice(0, S.batas).map(barisNasabah).join('') || '<p class="soft sec">Belum ada nasabah di sini. Tambahkan satu per satu, atau tempel daftar nama satu kelas sekaligus.</p>'}</div>
  ${l.length > S.batas ? '<p class="sec"><button class="btn alt" data-a="lagi">Tampilkan lebih banyak</button></p>' : ''}`;
};
P.buku = () => {
  const m = nas(S.id); if (!m) return '<div class="in buku"><button class="back" data-a="ke" data-v="nasabah">' + ic('back') + 'Nasabah</button><h1>Nasabah tidak ditemukan</h1></div>';
  const s = saldo(m);
  return `<div class="in buku"><button class="back" data-a="ke" data-v="nasabah">${ic('back')}Nasabah</button>
  <div class="who"><div><h2>${h(m.nama)}</h2><p class="soft">${h(nomor(m.id))}, ${h(m.jenis)}${m.grup ? ', ' + h(m.grup) : ''}</p></div>
  <div class="row aksi"><button class="btn alt" data-a="dlg" data-v="kartu">Kartu QR</button><button class="btn alt" data-a="dlg" data-v="nasabah" data-x="${h(m.id)}">Ubah data</button></div></div>
  <div><p class="soft">Saldo</p><p class="big num">${rp(s)}</p><p class="soft">${poin(s)}</p></div>
  <div class="row"><button class="btn" data-a="dlg" data-v="setor">${ic('plus')}Setor limbah</button><button class="btn" data-a="dlg" data-v="tarik" ${s < Math.max(1, S.cfg.min) ? 'disabled' : ''}>${ic('tarik')}Cairkan saldo</button></div>
  ${s < S.cfg.min ? `<p class="soft small">Saldo bisa dicairkan mulai ${rp(S.cfg.min)}.</p>` : ''}</div>`;
};
P.riwayat = () => {
  const m = nas(S.id); if (!m) return '';
  return `<h2>Riwayat</h2><div class="list">${[...m.tx].reverse().slice(0, S.batas).map(t => barisTx(t, 1)).join('') || '<p class="soft">Belum ada transaksi.</p>'}</div>${m.tx.length > S.batas ? '<p class="sec"><button class="btn alt" data-a="lagi">Tampilkan lebih banyak</button></p>' : ''}`;
};
const RENTANG = { hari: 'Hari ini', minggu: '7 hari', bulan: 'Bulan ini', semua: 'Semua' };
const mulaiRentang = () => ({ hari: hariIni(), minggu: hariIni() - 6 * 864e5, bulan: awalBulan(), semua: 0 }[S.rentang]);
P.lap = () => {
  const r = rekap(semuaTx().filter(t => t.t >= mulaiRentang())), j = Object.values(r.jenis).sort((a, b) => b.r - a.r), mx = j[0]?.r || 1;
  const o = Object.values(r.orang).sort((a, b) => b.r - a.r).slice(0, 8);
  return `<div class="strip"><dl class="in"><div><dt>Nilai setoran</dt><dd>${rp(r.masuk)}</dd></div><div><dt>Saldo dicairkan</dt><dd>${rp(r.keluar)}</dd></div><div><dt>Berat limbah</dt><dd>${angka(Object.values(r.kg).reduce((a, b) => a + b, 0), 1)} kg</dd></div></dl></div>
  <div class="in split"><section class="sec"><h2>Nilai per jenis limbah</h2><div class="bars">${j.map(x => `<div class="bar"><span><b>${h(x.n)}</b> <span class="soft">${angka(x.q)} ${h(x.u)}</span></span><span class="num">${rp(x.r)}</span><i class="${x.c}" style="width:${x.r / mx * 100}%"></i></div>`).join('') || '<p class="soft">Belum ada setoran pada rentang ini.</p>'}</div></section>
  <section class="sec"><h2>Penyetor terbesar</h2><div class="list">${o.map(x => `<button class="item" data-a="buka" data-v="${h(x.m.id)}"><span class="ava ${warna(x.m)}">${inisial(x.m.nama)}</span><span><b>${h(x.m.nama)}</b></span><span class="num">${rp(x.r)}</span></button>`).join('') || '<p class="soft">Belum ada.</p>'}</div></section></div>`;
};
P.contohHapus = () => S.nasabah.some(m => m.demo) ? '<section class="sec"><h2>Data contoh</h2><p>Hapus semua nasabah contoh sebelum mulai dipakai sungguhan.</p><p style="margin-top:12px"><button class="btn bad" data-a="hapusContoh">Hapus data contoh</button></p></section>' : '';
const barisHarga = (j = { nama: '', cat: 'plastik', unit: 'kg', harga: '' }) => `<div class="harga"><input name="nama" aria-label="Jenis limbah" placeholder="Jenis limbah" value="${h(j.nama)}" maxlength="40">
<select name="cat" aria-label="Kelompok">${Object.entries(CAT).map(([k, v]) => `<option value="${k}" ${k === j.cat ? 'selected' : ''}>${v}</option>`).join('')}</select>
<select name="unit" aria-label="Satuan">${['kg', 'buah'].map(u => `<option ${u === j.unit ? 'selected' : ''}>${u}</option>`).join('')}</select>
<input name="harga" inputmode="numeric" aria-label="Harga per satuan dalam rupiah" placeholder="Harga (Rp)" value="${j.harga ? angka(j.harga, 0) : ''}" data-uang><button type="button" class="x" data-a="hapusHarga" aria-label="Hapus jenis ini">${ic('x')}</button></div>`;

const merek = () => `<p class="merek"><img class="logo" src="${LOGO}" alt=""><span>${h(S.cfg.bank)}</span></p>`;
P.pasang = () => typeof PWA === 'undefined' ? '' : PWA.html();
const isianAtur = () => `<div class="two"><label class="f">Nama bank sampah<input id="a-bank" value="${h(S.cfg.bank)}" maxlength="50" required></label>
  <label class="f">Pencairan paling sedikit (Rp)<input id="a-min" inputmode="numeric" data-uang value="${angka(S.cfg.min, 0)}"></label>
  <label class="f">Nilai 1 poin (Rp)<input id="a-poin" inputmode="numeric" data-uang value="${angka(S.cfg.poin, 0)}" required></label>
  ${store?.server || S.awal ? `<label class="f">Alamat internet<input id="a-alamat" type="url" placeholder="https://bank.example.com" autocomplete="off" value="${h(S.alamat || S.cfg.alamat || '')}" ${S.alamat ? 'readonly' : ''}><small>${S.alamat ? 'Diatur di pengaturan.env.' : 'Dipakai di QR kartu. Boleh diisi nanti, tetapi harus sebelum mencetak kartu.'}</small></label>` : ''}</div>
  <section style="padding-top:12px"><h2>Harga limbah</h2><p class="soft" style="margin:4px 0 14px">Harga awal hanya contoh, sesuaikan dengan pengepul Anda. Perubahan harga tidak mengubah setoran yang sudah tercatat.</p>
  <div class="harga h"><span>Jenis</span><span>Kelompok</span><span>Satuan</span><span>Harga per satuan</span><span></span></div><div id="harga">${S.cfg.jenis.map(barisHarga).join('')}</div>
  <p style="margin-top:12px"><button type="button" class="btn alt" data-a="tambahHarga">${ic('plus')}Tambah jenis</button></p></section>`;
const isianLogo = () => `<div class="row"><img class="logo besar" id="l-gambar" src="${LOGO}" alt="Logo sekarang"><div><label class="btn alt">Pilih gambar logo<input type="file" id="logo" accept="image/*" hidden></label><p class="soft small" style="margin-top:6px">Tampil di halaman, kartu, dan ikon HP. Paling baik gambar persegi, minimal 512 piksel.</p></div></div>`;
const V = {
  loket: () => `<div class="band"><div class="in hero"><div class="find">${merek()}<h1>Setor atau cairkan di sini</h1>
  <form data-f="cari"><input id="q" type="search" autocomplete="off" aria-label="Cari nasabah" placeholder="Nama atau nomor nasabah" value="${h(S.q)}"><button type="button" class="btn" data-a="dlg" data-v="pindai">${ic('loket')}Pindai kartu</button></form>${bag('hits')}</div>${bag('pile', 'section', 'pile')}</div></div>
  ${bag('fakta', 'div', 'strip')}<div class="in">${bag('galat')}${bag('akhir', 'section', 'sec')}</div>`,
  nasabah: () => `<div class="in"><div class="top"><h1>Nasabah</h1><div class="row"><button class="btn" data-a="dlg" data-v="nasabah">${ic('plus')}Tambah</button><button class="btn alt" data-a="dlg" data-v="banyak">Tambah banyak</button></div></div>
  <div class="filter"><input id="q" type="search" autocomplete="off" aria-label="Cari nasabah" placeholder="Cari nama, nomor, atau kelas" value="${h(S.q)}"><div class="chips">${['Semua', ...JENIS].map(j => `<button data-a="saring" data-v="${j}" aria-pressed="${S.saring === j}">${j}</button>`).join('')}</div></div>${bag('galat')}${bag('daftar')}</div>`,
  buku: () => `${bag('buku', 'div', 'band')}<div class="in">${bag('galat')}${bag('riwayat', 'section', 'sec')}</div>`,
  laporan: () => `<div class="in"><div class="top"><h1>Laporan</h1><button class="btn alt" data-a="csv">Unduh tabel (CSV)</button></div><div class="chips" style="padding-bottom:20px">${Object.entries(RENTANG).map(([k, v]) => `<button data-a="rentang" data-v="${k}" aria-pressed="${S.rentang === k}">${v}</button>`).join('')}</div>${bag('galat')}</div>${bag('lap')}`,
  atur: () => `<div class="in"><div class="top"><h1>Pengaturan</h1><claude-share></claude-share></div>${bag('galat')}<form data-f="atur" class="form">
  ${isianAtur()}
  <p class="err" id="a-err" role="alert"></p><p><button class="btn">Simpan pengaturan</button></p></form>
  ${store?.server ? `<section class="sec"><h2>Petugas dan nasabah</h2><p>Petugas lain masuk di alamat ini dengan nama masing-masing dan sandi yang sama. Nasabah melihat saldo di <b>${h(new URL('saldo', window.ALAMAT || location.href).href)}</b>.</p><p style="margin-top:12px"><button class="btn alt" data-a="keluar">Keluar sebagai ${h(saya)}</button></p></section><section class="sec"><h2>Logo</h2>${isianLogo()}<p style="margin-top:8px"><button class="link" data-a="logoBawaan">Kembali ke logo bawaan</button></p></section>
  <section class="sec"><h2>Sandi petugas</h2>${S.sandiBerkas ? '<p>Sandi diatur di berkas pengaturan.env pada komputer server.</p>' : '<p>Setelah diganti, semua petugas lain harus masuk lagi.</p><p style="margin-top:12px"><button class="btn alt" data-a="dlg" data-v="sandi">Ganti sandi</button></p>'}</section><section class="sec"><h2>Cadangan data</h2><p>Unduh seminggu sekali dan simpan di tempat aman. Berkas ini memuat data semua nasabah.</p><p style="margin-top:12px"><a class="btn alt" href="api/cadangan" download>Unduh cadangan</a></p></section>` : store?.lokal ? '' : '<section class="sec"><h2>Petugas lain</h2><p>Undang petugas lewat tombol Bagikan di halaman ini, dengan akses Editor. Orang tanpa akses Editor tidak bisa melihat data nasabah.</p></section>'}${bag('pasang')}${bag('contohHapus')}</div>`,
};
const MENU = [['loket', 'Loket'], ['nasabah', 'Nasabah'], ['laporan', 'Laporan'], ['atur', 'Pengaturan']];
function gambarNav() {
  nav.innerHTML = `<img class="logo" src="${LOGO}" alt=""><b>${h(S.cfg.bank)}</b>` + MENU.map(([k, v]) => `<button data-a="ke" data-v="${k}" ${k === S.view || (k === 'nasabah' && S.view === 'buku') ? 'aria-current="page"' : ''}>${ic(k)}${v}</button>`).join('');
}
function segarkan() {
  main.querySelectorAll('[data-p]').forEach(e => { const s = P[e.dataset.p](); if (e._s !== s) { e._s = s; e.innerHTML = s; } });
  petugas();
}
function gambar() { gambarNav(); main.innerHTML = V[S.view](); segarkan(); }
async function petugas() {
  const e = [...main.querySelectorAll('[data-by]')]; if (!e.length || !user) return;
  const p = await user.profiles([...new Set(e.map(x => x.dataset.by))]);
  e.forEach(x => { const n = p[x.dataset.by]?.name; if (n) x.textContent = ', oleh ' + n; });
}
function ke(v, id = null) {
  S.view = v; S.id = id; S.q = ''; S.batas = 60; gambar(); scrollTo(0, 0);
  if (v !== 'buku') try { history.replaceState(null, '', '#' + v); } catch {}
}

/* ---------- dialog ---------- */
const bingkai = (judul, isi, kaki = '') => `<header><h2 id="dlg-t">${judul}</h2><button type="button" class="x" data-a="tutup" aria-label="Tutup">${ic('x')}</button></header><div class="body">${isi}<p class="err" id="d-err" role="alert" hidden></p></div>${kaki ? `<footer>${kaki}</footer>` : ''}`;
const D = {
  setor: () => {
    const m = nas(S.id);
    return bingkai('Setoran ' + h(m.nama), `<div>${S.cfg.jenis.map((j, i) => `<div class="tim"><span class="ava ${cat(j.cat)}">${h(j.nama[0]).toUpperCase()}</span><label for="s-${i}"><b>${h(j.nama)}</b><br><span class="soft small">${rp(j.harga)} per ${h(j.unit)}</span></label>
    <div class="step"><button type="button" data-a="step" data-v="${i}" data-x="-1" aria-label="Kurangi ${h(j.nama)}">−</button><input id="s-${i}" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="${h(j.nama)}, ${h(j.unit)}"><button type="button" data-a="step" data-v="${i}" data-x="1" aria-label="Tambah ${h(j.nama)}">+</button></div></div>`).join('') || '<p>Belum ada jenis limbah. Isi daftar harga di Pengaturan.</p>'}</div>`,
      `<div class="tot"><span id="s-ket">Isi berat limbah</span><span class="num" id="s-tot">Rp0</span></div><button class="btn" data-a="simpanSetor" id="s-ok">Simpan setoran</button>`);
  },
  tarik: () => {
    const m = nas(S.id), s = saldo(m), c = [10000, 20000, 50000, 100000].filter(n => n < s && n >= S.cfg.min);
    return bingkai('Cairkan saldo ' + h(m.nama), `<p>Saldo tersedia <b>${rp(s)}</b></p><label class="f">Jumlah tunai (Rp)<input id="t-r" class="uang" inputmode="numeric" data-uang autocomplete="off" placeholder="0"></label>
    <div class="chips">${c.map(n => `<button type="button" data-a="nominal" data-v="${n}">${rp(n)}</button>`).join('')}<button type="button" data-a="nominal" data-v="${s}">Semua saldo</button></div>`,
      `<div class="tot"><span>Sisa saldo</span><span class="num" id="t-sisa">${rp(s)}</span></div><button class="btn" data-a="simpanTarik">Serahkan uang & catat</button>`);
  },
  struk: x => {
    const m = nas(S.id), t = m.tx.find(o => o.i === x), i = m.tx.indexOf(t), s = saldo({ tx: m.tx.slice(0, i + 1) });
    return bingkai(t.k === 'in' ? 'Setoran tersimpan' : 'Pencairan tercatat', `<div class="row"><span class="ok">${ic('ok')}</span><div><b>${h(m.nama)}</b><p class="soft">${h(nomor(m.id))}, ${tgl(t.t)} ${jam(t.t)}</p></div></div>
    <div class="struk">${(t.l || []).map(l => `<div><span>${h(l.n)}, ${angka(l.q)} ${h(l.u)}</span><span class="num">${rp(l.r)}</span></div>`).join('')}<div><b>${t.k === 'in' ? 'Total setoran' : 'Uang diserahkan'}</b><b class="num">${rp(t.r)}</b></div><div class="sum"><span>Saldo</span><span class="num">${rp(s)}</span></div></div>`,
      `<button class="btn" data-a="tutup">Selesai</button><button class="btn alt" data-a="salin" data-v="${h(x)}">Salin struk untuk WhatsApp</button>`);
  },
  kartu: () => bingkai('Kartu ' + h(nas(S.id).nama), '<div id="k-tempat" style="aspect-ratio:1012/638"></div><p class="soft">Nasabah boleh menyimpan gambar ini di HP atau membawa cetakannya.</p>' + (nas(S.id).kunci ? (/^(127\.|localhost)/.test(new URL(tautanSaldo(nas(S.id))).hostname) ? '<p class="err">Alamat internet belum diisi di Pengaturan. QR ini hanya jalan di komputer ini, jangan dicetak dulu.</p>' : '') + '<p>Saat QR dipindai kamera HP, halaman saldo nasabah ini terbuka tanpa perlu masuk.</p><div class="row"><button class="link" data-a="tautan">Salin tautan saldo</button><button class="link" data-a="dlg" data-v="kode">Kartu hilang, ganti kode</button></div>' : ''),
    unduh ? '<button class="btn" data-a="png">Simpan gambar kartu</button><button class="btn alt" data-a="pdf1">Unduh PDF untuk dicetak</button>' : '<p>Tekan lama gambar kartu untuk menyimpannya.</p>'),
  nasabah: x => {
    const m = x ? nas(x) : { nama: '', jenis: JENIS.includes(S.saring) ? S.saring : 'Individu', grup: '', hp: '' };
    return bingkai(x ? 'Ubah data nasabah' : 'Nasabah baru', `<label class="f">Nama<input id="n-nama" maxlength="60" autocomplete="off" value="${h(m.nama)}"></label>
    <div class="two"><label class="f">Jenis<select id="n-jenis">${JENIS.map(j => `<option ${j === m.jenis ? 'selected' : ''}>${j}</option>`).join('')}</select></label><label class="f">Kelas / RT / instansi<input id="n-grup" maxlength="40" list="grup" autocomplete="off" value="${h(m.grup)}"></label></div>
    <label class="f">Nomor HP<small>Boleh dikosongkan</small><input id="n-hp" inputmode="tel" maxlength="20" autocomplete="off" value="${h(m.hp)}"></label>${grupList()}${x ? `<p><button class="link" data-a="dlg" data-v="hapus" data-x="${h(x)}">Hapus nasabah ini</button></p>` : ''}`,
      `<button class="btn" data-a="simpanNasabah" data-v="${h(x || '')}">${x ? 'Simpan perubahan' : 'Daftarkan & buat kartu'}</button>`);
  },
  banyak: () => bingkai('Tambah banyak nasabah', `<label class="f">Daftar nama<small>Satu nama per baris, bisa ditempel dari Excel. Paling banyak 100 sekaligus.</small><textarea id="b-nama"></textarea></label>
  <div class="two"><label class="f">Jenis<select id="b-jenis">${JENIS.map(j => `<option ${j === 'Sekolah' ? 'selected' : ''}>${j}</option>`).join('')}</select></label><label class="f">Kelas / RT / instansi<input id="b-grup" maxlength="40" list="grup" autocomplete="off"></label></div>${grupList()}`,
    '<button class="btn" data-a="simpanBanyak">Daftarkan semua</button>'),
  pindai: () => bingkai('Pindai kartu', `<div class="cam"><video id="cam" playsinline muted hidden></video><p id="cam-t">Arahkan QR kartu ke kotak</p></div>
  <button class="btn" data-a="kamera" id="cam-b">Nyalakan kamera</button><label class="btn alt">Foto kartu<input type="file" id="foto" accept="image/*" capture="environment" hidden></label>
  <form data-f="kode" class="row" style="flex-wrap:nowrap"><input id="kode" autocomplete="off" aria-label="Nomor nasabah" placeholder="Atau ketik 6 angka nomor nasabah"><button class="btn alt">Buka</button></form>`),
  batal: x => { const t = nas(S.id).tx.find(o => o.i === x); return bingkai('Batalkan transaksi ini?', `<p><b>${h(isiTx(t))}</b>, ${rp(t.r)}, ${tgl(t.t)}</p><p>Saldo dihitung ulang. Catatannya tetap terlihat di riwayat dengan tanda dibatalkan.</p>`, `<button class="btn bad" data-a="batalkan" data-v="${h(x)}">Batalkan transaksi</button><button class="btn alt" data-a="tutup">Tidak jadi</button>`); },
  sandi: () => bingkai('Ganti sandi petugas', '<label class="f">Sandi lama<input id="g-lama" type="password" autocomplete="current-password"></label><label class="f">Sandi baru<small>Paling sedikit 8 huruf</small><input id="g-baru" type="password" autocomplete="new-password"></label><label class="f">Ulangi sandi baru<input id="g-ulang" type="password" autocomplete="new-password"></label>', '<button class="btn" data-a="gantiSandi">Ganti sandi</button>'),
  kode: () => bingkai('Ganti kode kartu?', '<p>Kartu dan tautan saldo yang lama tidak bisa lagi dipakai untuk melihat saldo. Setelah ini berikan kartu baru ke nasabah.</p>', '<button class="btn" data-a="gantiKode">Ganti kode</button><button class="btn alt" data-a="tutup">Tidak jadi</button>'),
  hapus: x => { const m = nas(x), s = saldo(m); return bingkai('Hapus ' + h(m.nama) + '?', s ? `<p>Saldo masih ${rp(s)}. Cairkan dulu sampai nol, baru nasabah bisa dihapus.</p>` : '<p>Data dan seluruh riwayatnya hilang, termasuk dari laporan. Ini tidak bisa dikembalikan.</p>', s ? '<button class="btn alt" data-a="tutup">Mengerti</button>' : `<button class="btn bad" data-a="hapusNasabah" data-v="${h(x)}">Hapus nasabah</button><button class="btn alt" data-a="tutup">Tidak jadi</button>`); },
};
const grupList = () => `<datalist id="grup">${[...new Set(S.nasabah.map(m => m.grup).filter(Boolean))].map(g => `<option value="${h(g)}">`).join('')}</datalist>`;
function buka(n, x) {
  matikanKamera(); S.d = { n, x, id: uid(), at: Date.now() }; dlg.innerHTML = D[n](x); if (!dlg.open) dlg.showModal();
  if (n === 'kartu') kartuKanvas(nas(S.id), S.cfg.bank).then(c => { const i = new Image(); i.className = 'kartu'; i.alt = 'Kartu QR ' + nas(S.id).nama + ', nomor ' + nomor(S.id); i.src = c.toDataURL(); $('#k-tempat')?.replaceChildren(i); }).catch(() => galatDlg('Gambar kartu gagal dibuat. Periksa koneksi lalu buka lagi.'));
  if (n === 'pindai') nyalakanKamera();
  if (n === 'nasabah' && !x) $('#n-nama').focus();
  if (n === 'tarik') $('#t-r').focus();
}
const tutup = () => dlg.close();
dlg.addEventListener('close', () => { matikanKamera(); S.d = null; dlg.innerHTML = ''; });
const baruStruk = () => S.d?.n === 'struk' && Date.now() - S.d.at < 450;
dlg.addEventListener('click', e => { if (e.target === dlg && !baruStruk()) { const r = dlg.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) tutup(); } });
const galatDlg = s => { const e = $('#d-err'); if (e) { e.textContent = s; e.hidden = !s; e.scrollIntoView({ block: 'nearest' }); } else toast(s); };
async function kerja(btn, f) { // satu tekan = satu kali jalan
  if (btn.disabled) return; const t = btn.textContent; btn.disabled = true; btn.textContent = 'Menyimpan…'; galatDlg.n = 0;
  if (S.d) galatDlg('');
  try { await f(btn); } catch (e) { S.d ? galatDlg(salah(e)) : toast(salah(e)); }
  finally { if (btn.isConnected) { btn.disabled = false; btn.textContent = t; } }
}
const barisSetor = () => S.cfg.jenis.map((j, i) => { const q = baca($('#s-' + i)?.value || ''); return { n: j.nama, c: j.cat, u: j.unit, q, r: Math.round(q * j.harga) }; }).filter(l => l.q);
function hitung() {
  if (S.d?.n === 'setor') { const l = barisSetor(), r = l.reduce((s, x) => s + x.r, 0); $('#s-tot').textContent = rp(r); $('#s-ket').textContent = l.length ? l.length + ' jenis, ' + poin(r) : 'Isi berat limbah'; }
  if (S.d?.n === 'tarik') { const s = saldo(nas(S.id)) - bulat($('#t-r').value); $('#t-sisa').textContent = s < 0 ? 'Saldo kurang' : rp(s); }
}
const nomorBaru = pakai => { let n; do n = String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000); while (nas(n) || pakai?.has(n)); return n; };
const catat = async (t, btn) => {
  const id = S.id; t = { i: S.d.id, t: Date.now(), ...t }; if (saya) t.b = saya;
  await store.ubah(id, m => ({ tx: tambahTx(m, t, S.cfg.min) }));
  for (let n = 0; n < 40 && !nas(id)?.tx.some(o => o.i === t.i); n++) await tidur(100); // tunggu tampilan ikut terbarui
  if (S.d?.id !== t.i || S.id !== id) return;
  nas(id)?.tx.some(o => o.i === t.i) ? buka('struk', t.i) : (tutup(), toast('Tersimpan.'));
};
const simpanBerkas = async (nama, data) => {
  try { await unduh.save({ filename: nama, data }); } catch (e) { if (e.code !== 'declined') toast(e.code === 'host_unavailable' ? 'Aplikasi ini tidak bisa menyimpan berkas. Buka halaman ini di peramban.' : 'Berkas belum tersimpan. Coba lagi.'); }
};
const namaBerkas = s => s.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 60);

/* ---------- pindai ---------- */
const ambilNomor = t => /#(\d{6})-\w{8}$/.exec(String(t).trim())?.[1] ?? String(t).replace(/\D/g, '');
function terbaca(teks) {
  const id = ambilNomor(teks), m = id.length === 6 && nas(id);
  if (!m) return galatDlg(id.length === 6 ? 'Nomor ' + nomor(id) + ' tidak terdaftar di sini.' : 'Itu bukan kartu nasabah. Nomor nasabah terdiri dari 6 angka.');
  tutup(); ke('buku', id);
}
async function nyalakanKamera() {
  const tanda = S.d.id, t = $('#cam-t'), v = $('#cam');
  try {
    const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    if (S.d?.id !== tanda) { st.getTracks().forEach(x => x.stop()); return; }
    kam = st; v.srcObject = st; v.hidden = false; $('#cam-b').hidden = true; t.hidden = true; await v.play();
    let gagal = '';
    while (kam === st) {
      if (v.videoWidth && window.jsQR) { const k = bacaQR(v, v.videoWidth, v.videoHeight, 640); if (k && k !== gagal) { gagal = k; terbaca(k); } }
      await tidur(160);
    }
  } catch (e) { if (S.d?.id === tanda) { t.hidden = false; t.textContent = 'Kamera langsung tidak tersedia di sini. Pakai Foto kartu atau ketik nomornya.'; $('#cam-b').hidden = e.name !== 'NotAllowedError'; } }
}
function matikanKamera() { kam?.getTracks().forEach(t => t.stop()); kam = null; }

/* ---------- aksi ---------- */
const A = {
  ke: v => ke(v), buka: v => ke('buku', v), tutup, dlg: (v, x) => buka(v, x), kamera: nyalakanKamera,
  lagi: () => { S.batas += 100; segarkan(); },
  saring: (v, _, b) => { S.saring = v; tekan(b); segarkan(); }, rentang: (v, _, b) => { S.rentang = v; tekan(b); segarkan(); },
  step: (v, x) => { const e = $('#s-' + v), n = Math.max(0, Math.round((baca(e.value) + Number(x)) * 1000) / 1000); e.value = n ? String(n).replace('.', ',') : ''; hitung(); },
  nominal: v => { $('#t-r').value = angka(v, 0); hitung(); },
  simpanSetor: (_, __, b) => kerja(b, () => {
    const l = barisSetor(); if (!l.length) throw new Pesan('Isi berat paling sedikit satu jenis limbah.');
    if (l.some(x => x.q > 10000)) throw new Pesan('Ada berat di atas 10.000. Periksa lagi angkanya.');
    return catat({ k: 'in', r: l.reduce((s, x) => s + x.r, 0), l });
  }),
  simpanTarik: (_, __, b) => kerja(b, () => catat({ k: 'out', r: bulat($('#t-r').value) })),
  batalkan: (v, _, b) => kerja(b, async () => { await store.ubah(S.id, m => ({ tx: batalTx(m, v) })); tutup(); toast('Transaksi dibatalkan.'); }),
  simpanNasabah: (v, _, b) => kerja(b, async () => {
    const d = { nama: $('#n-nama').value.trim().replace(/\s+/g, ' '), jenis: $('#n-jenis').value, grup: $('#n-grup').value.trim(), hp: $('#n-hp').value.trim() };
    if (!d.nama) throw new Pesan('Nama belum diisi.');
    if (v) { await store.ubah(v, () => d); tutup(); toast('Perubahan disimpan.'); return; }
    const id = S.d.no ||= nomorBaru();
    await store.baru(id, { ...d, tx: [], dibuat: Date.now() });
    for (let n = 0; n < 40 && !nas(id); n++) await tidur(100);
    ke('buku', id); nas(id) ? buka('kartu') : tutup();
  }),
  simpanBanyak: (_, __, b) => kerja(b, async () => {
    const e = $('#b-nama'), l = e.value.split('\n').map(s => s.trim().replace(/\s+/g, ' ').slice(0, 60)).filter(Boolean);
    if (!l.length) throw new Pesan('Tempel paling sedikit satu nama.'); if (l.length > 100) throw new Pesan('Ada ' + l.length + ' nama. Bagi menjadi paling banyak 100 sekali tambah.');
    const jenis = $('#b-jenis').value, grup = $('#b-grup').value.trim(), pakai = new Set(), n = l.length;
    while (l.length) { // nama yang sudah masuk dihapus dari isian, jadi bila terputus tinggal tekan lagi
      const id = nomorBaru(pakai); pakai.add(id); b.textContent = `Menyimpan ${n - l.length + 1} dari ${n}…`;
      await store.baru(id, { nama: l[0], jenis, grup, hp: '', tx: [], dibuat: Date.now() }); l.shift(); if (e.isConnected) e.value = l.join('\n');
    }
    if (S.d?.n === 'banyak') tutup(); toast(n + ' nasabah terdaftar. Kartunya bisa diunduh dari daftar.');
  }),
  hapusNasabah: (v, _, b) => kerja(b, async () => { if (saldo(nas(v))) throw new Pesan('Saldo belum nol.'); await store.hapus(v); tutup(); ke('nasabah'); toast('Nasabah dihapus.'); }),
  salin: async v => {
    const m = nas(S.id), t = m.tx.find(o => o.i === v), s = saldo({ tx: m.tx.slice(0, m.tx.indexOf(t) + 1) });
    const s1 = [`*${S.cfg.bank}*`, `${m.nama} (${nomor(m.id)})`, `${tgl(t.t)} ${jam(t.t)}`, '', ...(t.l || []).map(l => `${l.n} ${angka(l.q)} ${l.u}: ${rp(l.r)}`), `*${t.k === 'in' ? 'Setoran' : 'Pencairan'}: ${rp(t.r)}*`, `Saldo: ${rp(s)} (${poin(s)})`, ...(m.kunci ? ['Lihat saldo: ' + tautanSaldo(m)] : [])].join('\n');
    try { await navigator.clipboard.writeText(s1); toast('Struk disalin. Tempel di WhatsApp nasabah.'); } catch { galatDlg('Peramban menolak menyalin. Ambil tangkapan layar struk ini.'); }
  },
  tautan: async () => { try { await navigator.clipboard.writeText(tautanSaldo(nas(S.id))); toast('Tautan disalin. Kirim hanya ke nasabah ini.'); } catch { galatDlg(tautanSaldo(nas(S.id))); } },
  gantiKode: (_, __, b) => kerja(b, async () => { await store.kodeBaru(S.id); buka('kartu'); toast('Kode diganti.'); }),
  gantiSandi: (_, __, b) => kerja(b, async () => {
    if ($('#g-baru').value !== $('#g-ulang').value) throw new Pesan('Ulangan sandi baru tidak sama.');
    await api('sandi', 'POST', { lama: $('#g-lama').value, baru: $('#g-baru').value }); tutup(); toast('Sandi diganti.');
  }),
  logoBawaan: (_, __, b) => kerja(b, async () => { await api('logo', 'DELETE'); logoServer(); gambar(); toast('Logo bawaan dipakai lagi.'); }),
  keluar: (_, __, b) => kerja(b, async () => { await api('keluar', 'POST', {}); location.reload(); }),
  png: (_, __, b) => kerja(b, async () => { const m = nas(S.id); await simpanBerkas(`kartu-${namaBerkas(m.nama)}-${m.id}.png`, await jadiBlob(await kartuKanvas(m, S.cfg.bank), 'image/png')); }),
  pdf1: (_, __, b) => kerja(b, async () => { const m = nas(S.id); await simpanBerkas(`kartu-${namaBerkas(m.nama)}-${m.id}.pdf`, await lembarPDF([m], S.cfg.bank)); }),
  pdf: (_, __, b) => kerja(b, async () => {
    if (!unduh) throw new Pesan('Unduhan tidak tersedia di tampilan ini. Buka halaman di peramban.');
    const l = cari(S.q).filter(m => S.saring === 'Semua' || m.jenis === S.saring);
    if (l.length > 200) throw new Pesan('Ada ' + l.length + ' kartu. Cari per kelas dulu, paling banyak 200 sekali unduh.');
    await simpanBerkas(`kartu-nasabah-${l.length}.pdf`, await lembarPDF(l, S.cfg.bank));
  }),
  csv: (_, __, b) => kerja(b, async () => {
    if (!unduh) throw new Pesan('Unduhan tidak tersedia di tampilan ini. Buka halaman di peramban.');
    const q = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    const r = [['Tanggal', 'Jam', 'Nomor', 'Nama', 'Jenis', 'Kelas/RT/instansi', 'Transaksi', 'Limbah', 'Jumlah', 'Satuan', 'Rupiah', 'Status']];
    semuaTx().filter(t => t.t >= mulaiRentang()).forEach(t => (t.k === 'in' ? t.l : [{ n: '', q: '', u: '', r: t.r }]).forEach(l => r.push([new Date(t.t).toLocaleDateString('sv-SE'), jam(t.t).replace('.', ':'), t.m.id, t.m.nama, t.m.jenis, t.m.grup, t.k === 'in' ? 'Setoran' : 'Pencairan', l.n, String(l.q).replace('.', ','), l.u, l.r, t.x ? 'Dibatalkan' : 'Sah'])));
    await simpanBerkas(`laporan-bank-resikan-${S.rentang}.csv`, '\ufeff' + r.map(x => x.map(q).join(';')).join('\r\n'));
  }),
  tambahHarga: () => { $('#harga').insertAdjacentHTML('beforeend', barisHarga()); $('#harga').lastElementChild.querySelector('input').focus(); },
  hapusHarga: (_, __, b) => b.closest('.harga').remove(),
  contoh: (_, __, b) => kerja(b, async () => {
    const H = S.cfg.jenis, hari = n => Date.now() - n * 864e5, pakai = new Set();
    const l = (i, q) => { const j = H[i % H.length]; return { n: j.nama, c: j.cat, u: j.unit, q, r: Math.round(q * j.harga) }; };
    const s = (n, ...p) => { const x = p.map(([i, q]) => l(i, q)); return { i: uid(), t: hari(n), k: 'in', l: x, r: x.reduce((a, y) => a + y.r, 0) }; };
    const o = (n, r) => ({ i: uid(), t: hari(n), k: 'out', r });
    for (const [nama, jenis, grup, tx] of [
      ['Dewi Lestari', 'Individu', 'RT 03', [s(16, [0, 4.5], [3, 6]), s(6, [4, 1.2], [0, 3]), o(3, 20000), s(.02, [0, 2.4])]],
      ['Rangga Pratama', 'Sekolah', 'Kelas 5A', [s(9, [2, 3.5], [0, 1.2]), s(.05, [4, .6], [2, 2])]],
      ['Nabila Putri', 'Sekolah', 'Kelas 5A', [s(12, [0, 2.8]), s(4, [5, 1.5], [1, 2])]],
      ['Warung Bu Tini', 'Umum', 'Pasar Baru', [s(14, [3, 14], [0, 6]), s(2, [4, 2.1], [3, 9]), o(1, 50000)]],
      ['Agus Salim', 'Individu', 'RT 01', [s(8, [2, 7]), s(1, [4, 1.4], [5, 2])]],
    ]) { const id = nomorBaru(pakai); pakai.add(id); await store.baru(id, { nama, jenis, grup, hp: '', tx, dibuat: hari(20), demo: true }); }
    toast('Data contoh dimasukkan. Bisa dihapus di Pengaturan.');
  }),
  hapusContoh: (_, __, b) => kerja(b, async () => { for (const m of S.nasabah.filter(x => x.demo)) await store.hapus(m.id); toast('Data contoh dihapus.'); }),
};
const tekan = b => b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
function bacaAtur(f) {
    const jenis = [...f.querySelectorAll('#harga .harga')].map(r => { const g = n => r.querySelector(`[name=${n}]`).value; return { nama: g('nama').trim(), cat: g('cat'), unit: g('unit'), harga: bulat(g('harga')) }; }).filter(j => j.nama || j.harga);
    const c = { bank: $('#a-bank').value.trim(), min: bulat($('#a-min').value), poin: bulat($('#a-poin').value), jenis, ...($('#a-alamat') && { alamat: $('#a-alamat').value.trim() }) };
    const s = !c.bank ? 'Nama bank sampah belum diisi.' : !c.poin ? 'Nilai 1 poin harus lebih dari nol.' : !jenis.length ? 'Sisakan paling sedikit satu jenis limbah.' : jenis.some(j => !j.nama || !j.harga) ? 'Setiap jenis limbah perlu nama dan harga.' : '';
    if (s) throw new Pesan(s);
    return c;
}
const simpanForm = (f, kirim) => kerja(f.querySelector('.btn:not([type]):not(label)'), async () => {
  const e = $('#a-err'); e.textContent = ''; try { await kirim(); } catch (x) { e.textContent = salah(x); }
});
const F = {
  masuk: async () => { try { await api('masuk', 'POST', { nama: $('#p-nama').value, sandi: $('#p-sandi').value }); location.reload(); } catch (e) { $('#p-err').textContent = salah(e); } },
  cari: () => { const l = cari(S.q), m = nas(ambilNomor(S.q)) || (l.length === 1 && l[0]); if (m) ke('buku', m.id); }, // pemindai USB mengetik nomor lalu Enter
  kode: () => terbaca($('#kode').value),
  atur: f => simpanForm(f, async () => { await store.config(bacaAtur(f)); toast('Pengaturan disimpan.'); }),
  awal: f => simpanForm(f, async () => {
    if ($('#w-sandi').value !== $('#w-ulang').value) throw new Pesan('Ulangan sandi tidak sama.');
    await api('awal', 'POST', { nama: $('#w-nama').value, sandi: $('#w-sandi').value, config: bacaAtur(f), logo: S.awal.logo }); location.reload();
  }),
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && baruStruk()) return; // ketukan ganda tidak boleh menutup struk yang baru muncul
  if (b && !b.disabled) A[b.dataset.a](b.dataset.v, b.dataset.x, b); });
document.addEventListener('submit', e => { e.preventDefault(); F[e.target.dataset.f]?.(e.target); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.matches('[data-uang]')) { const n = bulat(t.value); t.value = n ? angka(n, 0) : ''; }
  if (t.id === 'q') { S.q = t.value; S.batas = 60; segarkan(); } else hitung();
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && /^(s-\d+|t-r|n-\w+)$/.test(e.target.id) && e.target.tagName === 'INPUT') { e.preventDefault(); dlg.querySelector('footer .btn')?.click(); } });
document.addEventListener('change', async e => {
  if (e.target.id === 'logo' && e.target.files[0]) {
    try {
      const l = await siapkanLogo(e.target.files[0]);
      if (S.awal) { S.awal.logo = l; $('#l-gambar').src = 'data:image/png;base64,' + l[192]; } else { await api('logo', 'PUT', l); logoServer(); gambar(); toast('Logo diganti. HP yang sudah memasang aplikasi mengikuti belakangan.'); }
    } catch (x) { toast(x instanceof Pesan ? x.message : 'Gambar tidak bisa dibuka. Pakai PNG atau JPG.'); }
    return;
  }
  if (e.target.id !== 'foto' || !e.target.files[0]) return;
  galatDlg('');
  try { const k = await bacaFoto(e.target.files[0]); k ? terbaca(k) : galatDlg('QR tidak terbaca. Foto lebih dekat dan pastikan tidak buram.'); } catch { galatDlg('Foto tidak bisa dibuka. Coba lagi atau ketik nomornya.'); }
  e.target.value = '';
});
addEventListener('pwa', () => S.siap && segarkan());
addEventListener('hashchange', () => { const v = location.hash.slice(1); if (V[v] && v !== 'buku' && v !== S.view) ke(v); });
addEventListener('claude:export', e => { if (S.view === 'nasabah') e.detail.setRows('#daftar', cari(S.q).map(m => ({ Nomor: m.id, Nama: m.nama, Jenis: m.jenis, Kelompok: m.grup || '', Saldo: rp(saldo(m)) }))); });

/* ---------- mulai ---------- */
const nilai = () => Object.fromEntries([...document.querySelectorAll('input[id],select[id],textarea[id]')].filter(e => !/file|password/.test(e.type)).map(e => [e.id, e.value]));
const isiHarga = () => [...document.querySelectorAll('#harga .harga')].map(r => Object.fromEntries([...r.querySelectorAll('[name]')].map(e => [e.name, e.value])));
let pulih = null;
function terima(d) {
  const awal = !S.siap, cfgLama = S.cfg;
  S.nasabah = d.nasabah; S.cfg = { ...CONFIG_AWAL, ...(d.config || {}) }; S.siap = d.siap;
  if (store.server) window.ALAMAT = S.alamat || S.cfg.alamat || '';
  if (!S.siap) return;
  if (awal) {
    gambar();
    if (pulih?.harga && S.view === 'atur') $('#harga').innerHTML = pulih.harga.map(barisHarga).join('');
    if (pulih?.d && (pulih.d.n === 'pindai' || !S.id || nas(S.id))) try { buka(pulih.d.n, pulih.d.x); S.d.id = pulih.d.id; S.d.no = pulih.d.no; } catch { tutup(); }
    if (pulih) { Object.entries(pulih.v).forEach(([k, v]) => { const e = document.getElementById(k); if (e) e.value = v; }); hitung(); pulih = null; }
    return;
  }
  if (cfgLama.bank !== S.cfg.bank) gambarNav();
  segarkan();
}
const logoServer = () => pakaiLogo('ikon-192.png?v=' + Date.now());
// Pertama kali dijalankan: nama, logo, harga, dan sandi diisi di sini, tanpa menyunting berkas.
function setelanAwal(boleh) {
  $('#app').classList.add('masuk');
  if (!boleh) { main.innerHTML = `<div class="band pintu"><div class="in">${merek()}<h1>Belum siap dipakai</h1><p class="soft">Setelan awal harus dibuat dulu di komputer server. Buka alamat 127.0.0.1 yang tertulis di jendela aplikasinya.</p></div></div>`; return; }
  S.awal = {}; S.cfg = { ...S.cfg, bank: '' };
  main.innerHTML = `<div class="band pintu"><div class="in"><p class="merek"><img class="logo" src="${LOGO}" alt=""><span>bank-resikan</span></p><h1>Setelan awal</h1><p class="soft">Isi sekali di sini, lalu aplikasi siap dipakai. Semuanya bisa diubah lagi di Pengaturan.</p></div></div>
  <div class="in"><form data-f="awal" class="form"><section class="sec"><h2>Petugas pertama</h2><div class="two"><label class="f">Nama Anda<input id="w-nama" maxlength="40" autocomplete="username" required></label>
  <label class="f">Sandi petugas<input id="w-sandi" type="password" minlength="8" autocomplete="new-password" required><small>Paling sedikit 8 huruf, dipakai bersama semua petugas.</small></label><label class="f">Ulangi sandi<input id="w-ulang" type="password" autocomplete="new-password" required></label></div></section>
  <section class="form"><h2>Logo</h2>${isianLogo()}</section><section class="form"><h2>Bank sampah</h2>${isianAtur()}</section>
  <p class="err" id="a-err" role="alert"></p><p><button class="btn">Simpan dan mulai</button></p></form></div>`;
}
function pintu() {
  $('#app').classList.add('masuk');
  main.innerHTML = `<div class="band pintu"><div class="in">${merek()}<h1>Masuk petugas</h1><p class="soft">Nasabah yang ingin melihat saldo: buka <a class="link" href="saldo">halaman saldo</a>.</p></div></div><div class="in sec"><form data-f="masuk" class="form sempit"><label class="f">Nama Anda<input id="p-nama" autocomplete="username" maxlength="40" required></label><label class="f">Sandi petugas<input id="p-sandi" type="password" autocomplete="current-password" required></label><p class="err" id="p-err" role="alert"></p><button class="btn">Masuk</button></form></div>`;
}
async function mulai(lama) {
  const v = location.hash.slice(1); if (V[v] && v !== 'buku') S.view = v;
  if (lama?.view) { pulih = lama; S.view = lama.view; S.id = lama.id; S.q = lama.q; }
  const galat = s => { S.galat = s; S.siap ? segarkan() : s && (main.innerHTML = `<p class="wait">${h(s)}</p>`); };
  if (window.claude?.use) {
    const [db, u, dn] = await Promise.all(['db', 'user', 'downloads'].map(n => claude.use(n).catch(() => null)));
    unduh = dn; user = u;
    if (!db) { main.innerHTML = '<p class="wait">Data tidak bisa dibuka di tampilan ini. Masuk ke akun Claude Anda, lalu buka lagi halaman ini.</p>'; return; }
    if (u) { saya = await u.id(); if (!await u.canEdit()) { main.innerHTML = '<p class="wait">Halaman ini khusus petugas. Minta pemilik bank sampah mengundang Anda dengan akses Editor.</p>'; return; } }
    store = simpanBersama(db, galat);
  } else {
    let sesi = null;
    // Hanya memakai penyimpanan lokal bila memang tidak ada server (404). Saat jaringan putus: tunggu,
    // jangan sampai transaksi tercatat di HP ini saja.
    for (let n = 0; location.protocol !== 'file:'; n++) {
      try { sesi = await api('sesi'); if ('nama' in sesi) break; } catch (e) { if (e.status === 404) { sesi = null; break; } }
      main.innerHTML = '<p class="wait">Belum tersambung ke server bank sampah. Halaman ini mencoba lagi otomatis.</p>'; await tidur(4000);
    }
    if (sesi) { if (sesi.bank) S.cfg = { ...S.cfg, bank: sesi.bank }; logoServer(); }
    if (sesi?.awal) return setelanAwal(sesi.diServer);
    if (sesi && !sesi.nama) return pintu();
    if (sesi) { S.alamat = sesi.alamat; S.sandiBerkas = sesi.sandiBerkas; saya = sesi.nama; user = { profiles: async l => Object.fromEntries(l.map(n => [n, { name: n }])) }; store = simpanServer(galat); } else store = simpanLokal();
    unduh = { async save({ filename, data }) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); } };
  }
  gambarNav(); store.mulai(terima);
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ view: S.view, id: S.id, q: S.q, d: S.d, v: nilai(), harga: S.view === 'atur' ? isiHarga() : null }));
hot?.ready ? hot.ready(mulai) : mulai(hot?.data);
}
