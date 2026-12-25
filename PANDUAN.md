# Panduan bank-resikan

Aplikasi berjalan di satu komputer. Cloudflare Tunnel memberinya alamat internet, sehingga petugas dan nasabah bisa membukanya dari HP.

**Yang perlu disiapkan**

- Satu komputer yang menyala selama layanan dibuka. Contoh di sini memakai Windows.
- Internet. Jika internet mati, petugas masih bisa bekerja di komputer itu sendiri lewat http://127.0.0.1:8080.
- Akun Cloudflare yang memuat domain Anda.

Panduan ini memakai `example.com` sebagai contoh. Ganti dengan domain Anda sendiri.

Alamat aplikasi: **https://bank.example.com** untuk petugas, dan **https://bank.example.com/saldo** untuk nasabah.

## 1. Pasang aplikasi

1. Pasang Node.js versi LTS dari https://nodejs.org (paling rendah 22.13).
2. Di halaman GitHub proyek ini, pilih **Code > Download ZIP**, lalu ekstrak, misalnya menjadi `C:\bank-resikan`. Jangan taruh di folder OneDrive atau Google Drive, karena sinkronisasi bisa merusak database.
3. Klik dua kali `jalankan.bat`. Jendela hitam yang muncul jangan ditutup.
4. Di komputer itu juga, buka http://127.0.0.1:8080. Halaman **Setelan awal** muncul.
5. Isi nama dan sandi petugas, logo, nama bank sampah, batas pencairan, nilai poin, dan harga limbah. Alamat internet boleh dikosongkan dulu.
6. Tekan **Simpan dan mulai**.

Setelan awal hanya muncul sekali dan hanya bisa dibuka di komputer server, supaya orang lain tidak bisa mendahului lewat internet. Semua isinya bisa diubah lagi di **Pengaturan**.

Di Linux atau Mac, ganti langkah 3 dengan `sh jalankan.sh`.

## 2. Sambungkan Cloudflare Tunnel

1. Masuk ke https://dash.cloudflare.com. Pastikan `example.com` ada di daftar domain dan statusnya **Active**.
2. Buka **Networking > Tunnels > Create a tunnel**. Beri nama, misalnya `bank-resikan`.
3. Pilih Windows, lalu pasang `cloudflared` sesuai petunjuk di layar. Perintah pemasangannya berbentuk seperti ini, dijalankan di Command Prompt **sebagai administrator**:

   ```
   cloudflared.exe service install TOKEN_ANDA
   ```

   Dengan cara ini tunnel ikut menyala setiap komputer dinyalakan.
4. Di tab **Routes**, pilih **Add route > Published application**, lalu isi:

   | Kolom | Isi |
   |---|---|
   | Subdomain | `bank` |
   | Domain | `example.com` |
   | Service URL | `http://127.0.0.1:8080` |

   Jika ditolak karena catatan DNS `bank` sudah ada, hapus dulu catatan itu di menu **DNS** domain, lalu ulangi. Pastikan catatan itu memang tidak dipakai layanan lain.
5. Di aplikasi, buka **Pengaturan**, isi **Alamat internet** dengan `https://bank.example.com`, lalu simpan.
6. Pastikan `jalankan.bat` sedang berjalan.
7. Buka https://bank.example.com dari HP memakai data seluler, bukan WiFi. Halaman masuk harus muncul.

**Penting**

- Token tunnel sama rahasianya dengan sandi. Siapa pun yang memilikinya bisa menjalankan tunnel Anda.
- Jangan pakai Quick Tunnel (alamat `trycloudflare.com`) selain untuk mencoba. Alamatnya berganti setiap dijalankan, sehingga QR di kartu tidak berlaku lagi.
- Jangan pasang Cloudflare Access pada `/saldo`, karena nasabah akan diminta masuk.
- Nama menu Cloudflare bisa berubah sewaktu-waktu.

## 3. Menyala otomatis

1. Klik kanan `jalankan.bat` > **Create shortcut**.
2. Tekan `Windows + R`, ketik `shell:startup`, lalu Enter.
3. Pindahkan pintasan tadi ke folder yang terbuka.
4. Di pengaturan daya Windows, matikan mode tidur saat komputer tersambung listrik.

Aplikasi menyala setelah seseorang masuk ke Windows. Uji dengan menyalakan ulang komputer.

## 4. Sebelum mencetak kartu

1. Masuk sebagai petugas, buka **Pengaturan**, periksa logo, nama bank sampah, harga limbah, nilai poin, dan batas pencairan, lalu simpan.
2. Pastikan alamat nasabah yang tertulis di Pengaturan `https://bank.example.com/saldo`.
3. Daftarkan satu nasabah dan pindai QR-nya dengan kamera HP. Halaman saldonya harus terbuka.
4. Baru daftarkan yang lain dan cetak kartunya.

Alamat tersimpan di dalam QR. Jika alamat diganti, nasabah masih bisa membuka alamat baru dengan mengetik nomor dan kode, tetapi untuk memindai mereka perlu kartu baru.

## 5. Pasang di HP

Aplikasi bisa dipasang di layar utama, tanpa Play Store atau App Store. Bukanya harus lewat alamat `https://bank.example.com`.

| | Android (Chrome) | iPhone (Safari) |
|---|---|---|
| Petugas | Masuk, buka **Pengaturan > Pasang aplikasi** | Tombol **Bagikan > Tambah ke Layar Utama** |
| Nasabah | Pindai QR kartu, gulir ke bawah, tekan **Pasang aplikasi** | Pindai QR kartu, lalu **Bagikan > Tambah ke Layar Utama** |

- Jika tombolnya belum muncul di Android, pakai menu titik tiga Chrome > **Instal aplikasi** atau **Tambahkan ke layar utama**.
- Di iPhone, aplikasi yang baru dipasang bisa meminta masuk sekali lagi. Nasabah mengetik nomor dan kode yang ada di kartunya.
- Aplikasi tetap memerlukan internet untuk melihat saldo dan mencatat transaksi. Saat terputus, muncul pesan "Belum tersambung" dan transaksi tidak bisa dicatat.
- Pembaruan aplikasi terambil sendiri saat dibuka, tidak perlu dipasang ulang.

## 6. Pemakaian harian

| Keperluan | Caranya |
|---|---|
| Daftar satu orang | Nasabah > Tambah |
| Daftar satu kelas | Nasabah > Tambah banyak, tempel daftar nama (paling banyak 100) |
| Cetak kartu | Nasabah > cari kelasnya > Unduh kartu untuk dicetak. Cetak di A4 dengan skala 100% |
| Setor | Loket > Pindai kartu > Setor limbah > isi berat > Simpan setoran |
| Cairkan | Loket > Pindai kartu > Cairkan saldo > isi jumlah > Serahkan uang & catat |
| Salah catat | Buka nasabahnya > Riwayat > Batalkan |
| Kartu hilang | Buka nasabahnya > Kartu QR > Kartu hilang, ganti kode > cetak ulang |
| Laporan | Laporan > pilih rentang > Unduh tabel (CSV), bisa dibuka di Excel |

Setiap petugas masuk dengan namanya sendiri dan sandi yang sama. Nama itu tercatat di setiap transaksi.

Nasabah melihat saldo dengan memindai kartunya, atau membuka `bank.example.com/saldo` lalu mengetik nomor dan kode kartu.

## 7. Cadangan

**Membuat:** Pengaturan > **Unduh cadangan**, paling sedikit seminggu sekali. Simpan di luar komputer ini, misalnya di flashdisk. Isinya data semua nasabah, jadi jaga kerahasiaannya.

**Memulihkan:**

1. Tutup jendela aplikasi.
2. Di folder `data`, pindahkan `bank-resikan.db`, `bank-resikan.db-wal`, dan `bank-resikan.db-shm` (jika ada) ke tempat lain. Jangan langsung dihapus.
3. Salin berkas cadangan ke folder `data` dan ganti namanya menjadi `bank-resikan.db`.
4. Jalankan `jalankan.bat`, lalu periksa saldo beberapa nasabah.

**Pindah komputer:** lakukan bagian 1 di komputer baru, pulihkan cadangan, lalu pasang tunnel dengan token yang sama. Matikan aplikasi dan tunnel di komputer lama.

## 8. Jika ada masalah

| Gejala | Penyebab dan solusi |
|---|---|
| `Port 8080 sudah dipakai` | Aplikasi sudah berjalan di jendela lain. Jika bukan itu, salin `pengaturan.contoh.env` menjadi `pengaturan.env`, ganti `PORT`, lalu samakan Service URL di Cloudflare |
| Alamat internet menampilkan galat 502 | Tunnel hidup tetapi aplikasi mati. Jalankan `jalankan.bat` |
| Alamat internet menampilkan galat 1033 | Tunnel mati. Buka Services di Windows, jalankan layanan `cloudflared` |
| QR membuka `127.0.0.1` | **Alamat internet** di Pengaturan kosong saat kartu dibuat. Isi, lalu cetak lagi |
| Kamera tidak menyala | Buka lewat alamat `https://` dan izinkan kamera, atau pakai Foto kartu |
| `Terlalu banyak percobaan` | Tunggu 15 menit, atau jalankan ulang aplikasi |
| Lupa sandi petugas | Salin `pengaturan.contoh.env` menjadi `pengaturan.env`, isi `SANDI` dengan sandi baru, lalu jalankan ulang. Semua petugas perlu masuk lagi |
| Muncul "Belum siap dipakai" | Setelan awal belum dibuat. Buka http://127.0.0.1:8080 di komputer server |
