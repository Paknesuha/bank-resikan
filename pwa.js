// Pemasangan di layar utama HP (PWA). Perlu alamat https:// (atau 127.0.0.1).
const PWA = (() => {
  let tawaran = null;
  const terpasang = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const apel = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const kabari = () => dispatchEvent(new Event('pwa'));
  if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(e => console.warn('PWA', e));
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); tawaran = e; kabari(); });
  addEventListener('appinstalled', () => { tawaran = null; kabari(); });
  document.addEventListener('click', async e => {
    if (!e.target.closest('[data-pasang]') || !tawaran) return;
    const t = tawaran; tawaran = null; await t.prompt(); await t.userChoice; kabari();
  });
  return {
    html: () => terpasang ? '' : `<section class="sec"><h2>Pasang di HP</h2>${tawaran ? '<p>Aplikasi muncul di layar utama dan terbuka tanpa bilah peramban.</p><p style="margin-top:12px"><button type="button" class="btn alt" data-pasang>Pasang aplikasi</button></p>'
      : apel ? '<p>Buka halaman ini di Safari, tekan tombol Bagikan, lalu pilih <b>Tambah ke Layar Utama</b>.</p>'
      : '<p>Buka halaman ini di Chrome, tekan menu titik tiga, lalu pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>.</p>'}</section>`,
  };
})();
