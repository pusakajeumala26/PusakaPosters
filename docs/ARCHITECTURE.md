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

Manifest dibuat oleh `src/app/manifest.ts`. Service worker `public/sw.js` aktif pada deployment production; halaman navigasi mengutamakan jaringan dan menampilkan `/offline` jika offline. Hanya shell/aset statis dan model MediaPipe dicache. Route API, halaman admin, dan foto anggota tidak dicache agar data privat tidak tertinggal pada perangkat bersama. Detail ada di [sistem desain dan PWA](DESIGN.md).

## Feedback dan koneksi MCP portfolio

### Alur

1. Pengunjung membuka modal **Beri Feedback** lewat menu samping. Halaman penuh `/masukan` juga tersedia. Form tidak dibuka otomatis.
2. `POST /api/feedback` (multipart) memvalidasi isian, lalu **menyimpan ke database lebih dulu** (tabel `Feedback`, status `QUEUED`). Setelah respons dikirim (`after()`), server mencoba mengirim ke portfolio. Pengunjung tidak kehilangan masukan walau portfolio sedang bermasalah.
3. Pengiriman ulang otomatis: dari cron harian (`vercel.json`, `/api/cron/feedback`), saat admin membuka halaman Feedback, dan setelah tiap kiriman baru. Admin juga bisa menekan **Kirim ulang** per baris.

Alamat tool: `submit_feedback` (nama, isi, rating, peran, project `PusakaPosters`, `idempotency_key`). Persetujuan, honeypot, dan foto tidak diteruskan (lihat Kontrak portfolio).

### Pengaturan koneksi (super admin)

Super Admin > **MCP Server** (Koneksi portfolio): URL MCP, API key, sakelar Tersambung/Terputus, tombol **Tes koneksi**, dan status terakhir (waktu, hasil, durasi, keterangan). Tidak ada environment variable untuk MCP.

- URL harus `https`, tanpa kredensial, berupa nama domain (bukan IP/localhost) agar form admin tidak bisa dipakai memanggil alamat internal. Redirect tidak diikuti.
- API key dienkripsi AES-256-GCM dengan kunci turunan (HKDF-SHA256) dari `SESSION_SECRET`, disimpan di tabel `PortfolioConnection`, hanya ditampilkan tersamar (empat karakter terakhir), tidak pernah dikirim balik ke browser dan tidak dicatat di log. Jika `SESSION_SECRET` diganti, key tersimpan tidak terbaca dan harus diisi ulang.
- **Terputus**: feedback baru tetap tersimpan dan menunggu di antrean; tidak ada pengiriman. Sambungkan lagi untuk melanjutkan.
- **Tes koneksi** memanggil `GET <URL MCP>/health` tanpa key lebih dulu (membedakan masalah jaringan/DNS dari masalah key), lalu `tools/list` dengan key untuk memeriksa auth. Keduanya baca saja, jadi tidak membuat testimoni. Jika `tools/list` kosong, key tidak punya scope `feedback:write`. Hasilnya juga menyebut field yang belum didukung tool.

### Antrean dan penanganan error

Kolom `Feedback`: `id`, `syncStatus` (`QUEUED`/`SENT`/`FAILED`), `attempts`, `lastError`, `nextAttemptAt`, `remoteId`. Kolom `uncertain` dari versi lama tidak dipakai lagi (dibiarkan agar tanpa migrasi). `lastError` berisi penyebab, atau `penyebab|ringkasan` (mis. `invalid|name: terlalu pendek`).

Penyebab dipetakan dari `error.data.code` yang dikirim server portfolio (status HTTP hanya cadangan bila body bukan JSON-RPC). Retry hanya bila penyebabnya sementara dan server tidak menyatakan `retryable = false`, atau bila error jaringan/timeout.

| Penyebab | Kode server | Arti | Diulang? |
| --- | --- | --- | --- |
| `dns` | - | nama server tidak ditemukan | ya |
| `network` | - | koneksi gagal | ya |
| `timeout` | - | tidak ada jawaban dalam 10 detik | ya |
| `rate_limited` | `rate_limited` (429) | batas permintaan; `Retry-After` dihormati | ya |
| `server` | `internal` (5xx) | server portfolio bermasalah | ya, bila `retryable` bukan false |
| `unauthorized` | `unauthorized` (401) | API key ditolak | tidak |
| `forbidden_scope` | `forbidden_scope` (403) | key tanpa scope `feedback:write` | tidak |
| `invalid` | `invalid_params` (`isError` + `issues`) | isian ditolak; field dan pesannya tampil di admin | tidak |
| `protocol` | `parse_error`, `invalid_request`, `method_not_found` | permintaan tidak dikenali | tidak |

Jeda eksponensial dengan jitter: 30 dtk, 2 mnt, 8 mnt, 32 mnt, 2 jam (maksimal 5 percobaan, lalu `FAILED`). Satu baris hanya dikirim oleh satu pemroses (klaim atomik dengan lease 60 detik), dan baris `SENT` tidak pernah dikirim lagi. Penyebab spesifik ditampilkan di daftar Feedback admin.

### Kontrak portfolio

- **Idempotency**: id feedback lokal dikirim sebagai `idempotency_key` di setiap pengiriman dan retry. Balasan `duplicate: true` berarti key itu sudah diterima dan dianggap **berhasil** (`SENT`). Karena itu tidak ada lagi status "pengiriman tidak pasti"; **Kirim ulang** di admin aman dan tanpa konfirmasi.
- **Foto**: `avatar_url` hanya dikirim bila foto punya URL https publik yang permanen (maksimal 500 karakter, tanpa user:password). Foto profil disimpan di bucket Supabase privat dan hanya dibuka lewat signed URL yang kedaluwarsa (1 jam), jadi tidak punya URL permanen: `avatar_url` tidak dikirim dan portfolio menampilkan inisial.

### Anti-spam dan privasi

Honeypot, batas 3 kiriman per IP (di-hash) per 10 menit (di memori instance, jadi hanya pembatas ringan), checkbox persetujuan wajib, foto maksimal 2 MB (JPG/PNG/WebP, magic byte dicek lalu diubah ke WebP 256 px tanpa metadata). Log hanya mencatat kategori hasil, bukan key, isi, atau nama.

### Cron

Tambahkan `CRON_SECRET` (acak panjang) di environment Vercel agar Vercel Cron mengirim `Authorization: Bearer ...`. Tanpa itu, endpoint hanya bisa dipanggil admin yang sedang masuk. Jadwal harian dipilih agar cocok dengan paket Hobby.

### Rotasi key

1. Buat key baru di pengelolaan MCP portfolio.
2. Super Admin > MCP Server: tempel key baru, Simpan, lalu Tes koneksi.
3. Cabut key lama di server portfolio.


### Peran pengirim

Peran dipilih dari daftar umum (Mahasiswa, Pelajar, Engineer, Desainer, Pengusaha, Pendidik, Profesional, Lainnya). Setelah dipilih muncul isian detail (misalnya jurusan dan kampus). Keduanya disimpan digabung di kolom `role` (contoh: `Mahasiswa - Teknik Komputer di Universitas Syiah Kuala`). Saat dikirim ke portfolio, `role` dipotong 80 karakter sesuai batas tool `submit_feedback`; data lengkap tetap di database.


### Super Admin

Menu **Super Admin** (MCP Server dan Security) tampil di sidebar untuk pengunjung dan admin yang belum membuka akses super admin; menu tidak ditampilkan pada navigasi akun anggota biasa. Membukanya meminta `SUPER_ADMIN_PASSWORD` (terpisah dari password admin; login admin tidak membukanya). Sesi super admin aktif 30 menit, dengan modal pengingat 5 menit sebelum kedaluwarsa yang menyediakan aksi perpanjang atau logout. Sesi diverifikasi di server pada setiap API terkait. Koneksi portfolio ada di tab MCP Server; ganti password admin dan reset password anggota ada di tab Security. Detail masa sesi ada di [arsitektur](ARCHITECTURE.md).
