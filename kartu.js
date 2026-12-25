// Kartu nasabah (ukuran KTP, 300 dpi), lembar cetak A4 dalam PDF, dan pembaca QR.
const KW = 1012, KH = 638;
function gambarQR(g, teks, x, y, sisi) {
  const q = qrcode(0, 'M'); q.addData(teks); q.make();
  const n = q.getModuleCount(), s = Math.floor(sisi / (n + 8)), o = (sisi - s * n) / 2;
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, y, sisi, sisi, 22); g.fill();
  g.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect(Math.round(x + o) + c * s, Math.round(y + o) + r * s, s, s);
}
function muat(g, teks, lebar, besar, kecil, berat) { // kecilkan huruf, lalu potong bila masih kepanjangan
  for (let u = besar; u >= kecil; u -= 2) { g.font = `${berat} ${u}px Gabarito, sans-serif`; if (g.measureText(teks).width <= lebar) return teks; }
  while (teks && g.measureText(teks + '…').width > lebar) teks = teks.slice(0, -1);
  return teks + '…';
}
function gambarKartu(g, m, bank) {
  g.save(); g.beginPath(); g.roundRect(0, 0, KW, KH, 40); g.clip();
  g.fillStyle = '#08727f'; g.fillRect(0, 0, KW, KH);
  let x = 0; // alas: deretan bal limbah
  [['#8fd0ff', 380], ['#f3b492', 340], ['#cfd3dd', 292]].forEach(([w, l]) => {
    g.fillStyle = w; g.fillRect(x, KH - 62, l - 6, 62);
    g.fillStyle = '#07525d'; g.fillRect(x + l * .24, KH - 62, 9, 62); g.fillRect(x + l * .73, KH - 62, 9, 62); x += l;
  });
  g.fillStyle = '#a9efe9'; g.textBaseline = 'alphabetic'; g.fillText(muat(g, bank, 400, 40, 24, 500), 184, 104);
  g.save(); g.beginPath(); g.arc(108, 90, 56, 0, 7); g.clip(); g.drawImage(gambarLogo, 52, 34, 112, 112); g.restore();
  g.fillStyle = '#fff';
  const kata = m.nama.split(/\s+/), baris = [''];
  g.font = '600 66px Gabarito, sans-serif';
  kata.forEach(k => { const b = baris.at(-1), c = b ? b + ' ' + k : k; if (b && g.measureText(c).width > 520 && baris.length < 2) baris.push(k); else baris[baris.length - 1] = c; });
  baris.forEach((b, i) => g.fillText(muat(g, b, 520, 66, 38, 600), 56, 246 + i * 74));
  g.fillStyle = '#a9efe9';
  g.fillText(muat(g, [m.jenis, m.grup].filter(Boolean).join(', '), 520, 34, 24, 500), 56, 408);
  g.fillStyle = '#fff'; g.font = '600 58px Gabarito, sans-serif'; g.fillText(nomor(m.id), 56, m.kunci ? 480 : 506);
  if (m.kunci) { g.font = '500 32px Gabarito, sans-serif'; g.fillText('Kode ' + m.kunci.slice(0, 4) + ' ' + m.kunci.slice(4), 56, 532); }
  gambarQR(g, tautanSaldo(m) || m.id, 616, 108, 340);
  g.fillStyle = '#a9efe9'; g.font = '500 28px Gabarito, sans-serif'; g.textAlign = 'center'; g.fillText(m.kunci ? 'Pindai untuk lihat saldo' : 'Tunjukkan saat setor atau tarik', 786, 506);
  g.restore();
}
const gambarLogo = new Image(); gambarLogo.src = LOGO;
function pakaiLogo(src) { LOGO = src; gambarLogo.src = src; }
const hurufSiap = () => gambarLogo.decode().catch(() => {}).then(() => Promise.race([new Promise(r => setTimeout(r, 3000)), Promise.all([500, 600].map(b => document.fonts.load(b + ' 40px Gabarito'))).catch(() => {})])); // jaringan lambat: pakai huruf cadangan
const jadiBlob = (c, t, q) => new Promise((r, x) => c.toBlob(b => b ? r(b) : x(new Error('canvas')), t, q));
// Dengan server sendiri, QR berisi tautan saldo pribadi; tanpa server hanya nomor nasabah.
const tautanSaldo = m => m.kunci ? new URL('saldo#' + m.id + '-' + m.kunci, window.ALAMAT || location.href).href : '';
async function kartuKanvas(m, bank) {
  await hurufSiap();
  const c = document.createElement('canvas'); c.width = KW; c.height = KH;
  gambarKartu(c.getContext('2d'), m, bank); return c;
}
async function lembarPDF(daftar, bank) { // 10 kartu per halaman A4
  await hurufSiap();
  const hal = [];
  for (let i = 0; i < daftar.length; i += 10) {
    const c = document.createElement('canvas'); c.width = 2480; c.height = 3508;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 2480, 3508);
    daftar.slice(i, i + 10).forEach((m, n) => {
      g.save(); g.translate(208 + (n % 2) * (KW + 40), 79 + Math.floor(n / 2) * (KH + 40)); gambarKartu(g, m, bank); g.restore();
    });
    hal.push(new Uint8Array(await (await jadiBlob(c, 'image/jpeg', .92)).arrayBuffer()));
  }
  const bag = [], pos = [], enc = new TextEncoder(); let len = 0;
  const w = s => { const b = typeof s === 'string' ? enc.encode(s) : s; bag.push(b); len += b.length; };
  const obj = (n, f) => { pos[n] = len; w(n + ' 0 obj\n'); f(); w('\nendobj\n'); };
  w('%PDF-1.4\n');
  obj(1, () => w('<</Type/Catalog/Pages 2 0 R>>'));
  obj(2, () => w(`<</Type/Pages/Count ${hal.length}/Kids[${hal.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}]>>`));
  hal.forEach((j, i) => {
    const a = 3 + i * 3, isi = 'q 595.28 0 0 841.89 0 0 cm /G Do Q';
    obj(a, () => w(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</G ${a + 1} 0 R>>>>/Contents ${a + 2} 0 R>>`));
    obj(a + 1, () => { w(`<</Type/XObject/Subtype/Image/Width 2480/Height 3508/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>\nstream\n`); w(j); w('\nendstream'); });
    obj(a + 2, () => w(`<</Length ${isi.length}>>\nstream\n${isi}\nendstream`));
  });
  const xref = len;
  w(`xref\n0 ${pos.length}\n0000000000 65535 f \n` + pos.slice(1).map(p => String(p).padStart(10, '0') + ' 00000 n \n').join(''));
  w(`trailer\n<</Size ${pos.length}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(bag, { type: 'application/pdf' });
}

// Logo unggahan dijadikan persegi putih dalam ukuran yang dibutuhkan ikon HP. Hasilnya base64 tanpa awalan.
async function siapkanLogo(file) {
  const b = await createImageBitmap(file), buat = (sisi, isi) => {
    const c = document.createElement('canvas'); c.width = c.height = sisi; const g = c.getContext('2d');
    const s = sisi * isi / Math.max(b.width, b.height), w = b.width * s, t = b.height * s;
    g.fillStyle = '#fff'; g.fillRect(0, 0, sisi, sisi); g.imageSmoothingQuality = 'high'; g.drawImage(b, (sisi - w) / 2, (sisi - t) / 2, w, t);
    return c.toDataURL('image/png').split(',')[1];
  };
  return { 192: buat(192, .84), 512: buat(512, .84), maskable: buat(512, .66), apel: buat(180, .82) };
}

function bacaQR(sumber, w, h, maks) {
  const s = Math.min(1, maks / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.round(w * s); c.height = Math.round(h * s);
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(sumber, 0, 0, c.width, c.height);
  return jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height)?.data || '';
}
async function bacaFoto(file) {
  const b = await createImageBitmap(file);
  for (const m of [900, 1600, 500]) { const t = bacaQR(b, b.width, b.height, m); if (t) return t; }
  return '';
}
