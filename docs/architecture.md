# Arsitektur

## Gambaran sistem

```text
PWA/browser
  ├─ Next.js Server Components dan Route Handlers (Vercel)
  ├─ segmentasi foto lokal di browser (TensorFlow.js + MediaPipe)
  ├─ Neon PostgreSQL melalui Prisma 7 + @prisma/adapter-pg
  └─ Supabase Storage privat (akses server melalui service-role key)
```

Vercel menjalankan aplikasi di region `sin1` sesuai `vercel.json`. Database runtime memakai `DATABASE_URL`; Prisma CLI memakai `DIRECT_URL` dari `prisma.config.ts`. `src/lib/db.ts` membuat adapter Prisma dan `src/lib/postgres-url.ts` menetapkan TLS `verify-full` secara eksplisit.

## Batas akses produk

| Peran | Data dan kemampuan |
| --- | --- |
| Pengunjung | Beranda pendaftaran/login, feedback publik, halaman bantuan dan login admin. Tidak dapat membuka daftar atau foto anggota. |
| Anggota | Profil dan aktivitas akun sendiri, edit informasi/foto sendiri, ganti password sendiri, feedback. Tidak dapat menjelajah anggota lain. |
| Admin/panitia | Dashboard, seluruh direktori/foto anggota, status poster, ekspor CSV/ZIP, pengaturan leting dan pendaftaran, serta feedback. |
| Super admin | Pengaturan MCP portfolio, tes koneksi, antrean feedback, penggantian password admin, dan reset password anggota. Tidak otomatis menjadi akun anggota. |

Pemeriksaan otorisasi dilakukan di Server Component/service/Route Handler yang memiliki data. Menyembunyikan tautan UI bukan pengamanan akses.

## Domain data

Model Prisma ada di `prisma/schema.prisma`; migrasi berurutan ada di `prisma/migrations/`.

- `Member`: identitas, kode negara dan nomor telepon unik, gender, quote, universitas/prodi nullable untuk mendukung record lama, `passwordHash`, path foto, status poster, dan waktu.
- `MemberSession`: sesi opaque anggota; hanya digest token SHA-256 yang disimpan. Relasi cascade ke anggota.
- `MemberLoginEvent`: keberhasilan login anggota untuk agregasi metrik harian admin; bukan log semua aktivitas.
- `AuthThrottle`: jendela rate-limit bersama lintas instance untuk alur autentikasi.
- `Setting`: konfigurasi satu leting dan hash password admin yang dapat dirotasi.
- `Feedback`: masukan, foto opsional, dan status antrean pengiriman ke portfolio.
- `PortfolioConnection`: URL MCP dan API key yang dienkripsi; hanya petunjuk empat karakter key terlihat.

Tidak ada tabel invitation/kode undangan pada schema saat ini. `university` dan `prodi` nullable pada database, tetapi diwajibkan pada pendaftaran baru.

## Alur pendaftaran dan foto

1. Browser mengirim multipart form setelah memvalidasi nama, kontak, gender, universitas, prodi, password, dan foto.
2. `POST /api/member-auth/register` memeriksa Origin, sakelar upload, field, password, dan keberadaan file foto. Throttle database 20 form dengan validasi awal yang lolos per IP per satu jam dihitung sebelum decode gambar.
3. Browser mencoba menghapus latar dengan Body Segmentation/MediaPipe. Segmenter dimuat lazy; kegagalan cutout tidak menghalangi pengiriman foto asli.
4. Server memvalidasi byte gambar dan menormalisasi sumber menjadi WebP serta cutout transparan menjadi PNG menggunakan Sharp. Foto animasi/format yang tidak didukung ditolak.
5. Server mengunggah objek ke bucket privat Supabase pada `<slug-nama>-<id8>/original.webp` dan, jika tersedia, `cutout.png`; record PostgreSQL menyimpan metadata dan path.
6. Jika pembuatan record gagal setelah upload, endpoint mencoba menghapus objek yang sudah diunggah. Akun langsung memperoleh sesi anggota setelah pendaftaran sukses.

Foto profil yang ditampilkan memakai sumber WebP; hasil cutout PNG dipertahankan untuk kebutuhan desain. File tetap di Supabase Storage dan bukan binary PostgreSQL. Galeri admin membuat signed URL singkat dan unduhan ZIP dirakit di browser; arsip menyertakan `anggota.csv` di root.

## Sesi

- Cookie anggota `pp_member` berisi token acak opaque; database menyimpan hash token dan `expiresAt`.
- Cookie `pp_admin` dan `pp_super` adalah JWT HS256 dengan klaim peran dan masa kedaluwarsa.
- Semua sesi berdurasi 30 menit. UI mengingatkan 5 menit sebelum habis; pengguna dapat memperpanjang selama sesi masih aktif atau logout.
- Route renewal memverifikasi jenis dan validitas sesi di server. Reader sesi anggota tidak mengubah cookie saat render; cleanup cookie kedaluwarsa terjadi melalui Route Handler.
- Reset password anggota oleh super admin mencabut seluruh sesi anggota tersebut. Saat anggota mengganti password sendiri, sesi perangkat lain dicabut dan sesi yang dipakai untuk mengganti tetap aktif.

## Statistik admin

Beranda admin mengambil jumlah anggota, upload harian dan login berhasil harian selama 14 hari, serta tujuh pendaftaran paling baru. Zona agregasi tanggal adalah WIB (UTC+7). `MemberLoginEvent` hanya dicatat pada login anggota yang berhasil; jadi chart login bukan jumlah seluruh request/login gagal.

## PWA/offline

Manifest dibuat oleh `src/app/manifest.ts`. Service worker `public/sw.js` aktif pada deployment production; halaman navigasi mengutamakan jaringan dan menampilkan `/offline` jika offline. Hanya shell/aset statis dan model MediaPipe dicache. Route API, halaman admin, dan foto anggota tidak dicache agar data privat tidak tertinggal pada perangkat bersama. Detail ada di [sistem desain dan PWA](design-system.md).
