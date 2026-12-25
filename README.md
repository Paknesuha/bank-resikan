# bank-resikan

Aplikasi bank sampah untuk sekolah, pesantren, RT/RW, dan umum. Berjalan di satu komputer, dibuka dari web atau HP.

| Petugas | Nasabah |
|---|---|
| ![Halaman petugas](docs/petugas.png) | ![Halaman nasabah](docs/nasabah.png) |

## Fitur

- Kartu QR untuk setiap nasabah, bisa dicetak 10 kartu per lembar A4
- Setoran plastik, kertas, kaleng, dan jenis lain, dihitung menjadi rupiah dan poin
- Pencairan saldo di kasir, dengan struk untuk WhatsApp
- Nasabah melihat saldo dengan memindai kartunya, tanpa akun
- Setelan awal lewat peramban: logo, nama, harga, dan sandi
- Bisa dipasang di HP (PWA)
- Laporan CSV dan cadangan data

## Mulai

Perlu [Node.js](https://nodejs.org) 22.13 atau lebih baru. Tidak ada paket yang perlu dipasang.

```bash
npm start
```

Di Windows cukup klik dua kali `jalankan.bat`. Lalu buka http://127.0.0.1:8080 di komputer itu dan isi setelan awal.

Pemasangan lengkap, termasuk Cloudflare Tunnel supaya bisa dibuka dari HP, ada di [PANDUAN.md](PANDUAN.md).

## Data

Semua data ada di `data/bank-resikan.db` pada komputer server. Folder `data` dan `pengaturan.env` tidak ikut masuk ke Git.

## Pengembangan

```bash
npm test
```

| Berkas | Isi |
|---|---|
| `server.js` | API dan database SQLite |
| `index.html`, `app.js` | Halaman petugas |
| `saldo.html`, `saldo.js` | Halaman nasabah |
| `data.js` | Penyimpanan di sisi peramban |
| `kartu.js` | Kartu QR, PDF, pembaca QR, pengolah logo |
| `app.css` | Tampilan; warna ada di baris-baris awal |
| `sw.js`, `pwa.js`, `*.webmanifest` | PWA |

## Lisensi

[MIT](LICENSE). Pustaka QR yang disertakan punya lisensinya sendiri, lihat [LISENSI-PUSTAKA.txt](LISENSI-PUSTAKA.txt).

Dibuat oleh [smktiannajiyah.sch.id](https://smktiannajiyah.sch.id).
