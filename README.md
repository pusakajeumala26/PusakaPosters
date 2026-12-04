# PusakaPosters

PusakaPosters adalah PWA mobile-first untuk anggota Pusaka Jeumala mengelola profil dan foto pribadi, serta untuk panitia mengelola direktori foto dan progres poster. Aplikasi menggunakan Next.js App Router, Prisma 7, PostgreSQL Neon, Supabase Storage privat, dan Vercel.

## Status produk saat ini

- Aplikasi adalah platform multi-user dengan akun anggota berbasis nomor telepon unik dan password bcrypt. Kode undangan tidak digunakan.
- Anggota dapat melihat dan mengubah profil miliknya sendiri. Galeri seluruh anggota, status poster, ekspor, dan dashboard statistik hanya tersedia bagi admin.
- Super admin mengelola koneksi MCP portfolio dan password admin. Peran super admin berbeda dari admin.
- Pendaftaran anggota menerima nama, nomor telepon, gender, universitas, prodi, password, dan foto. Universitas dan prodi wajib untuk pendaftar baru; data lama boleh tetap kosong.
- Anggota baru mendapat batas 20 pendaftaran per alamat IP per jam. Penghitung berlaku setelah field dasar/password dan keberadaan foto wajib lolos validasi awal, sebelum decode/pemrosesan gambar.
- Sesi anggota, admin, dan super admin aktif 30 menit. Pengingat muncul 5 menit sebelum kedaluwarsa dengan pilihan memperpanjang sesi atau logout.
- Tema dapat mengikuti sistem perangkat atau dipilih terang/gelap. Tema gelap memakai latar hitam dan aksen gradasi biru animasi.

## Dokumentasi

- [Arsitektur dan alur data](docs/architecture.md)
- [Peta halaman dan alur pengguna](docs/product-and-pages.md)
- [Sistem desain dan PWA](docs/design-system.md)
- [Keamanan dan privasi](SECURITY.md)
- [Feedback dan koneksi MCP portfolio](docs/feedback.md)
- [Setup, deployment, dan pemeliharaan](docs/operations.md)
- [Panduan kontribusi dan alur PR](AGENTS.md)

## Teknologi

- Next.js 16 App Router, React 19, TypeScript
- Prisma ORM 7 dengan adapter PostgreSQL
- Neon PostgreSQL untuk data aplikasi
- Supabase Storage privat untuk foto
- Sharp untuk validasi dan normalisasi gambar di server
- TensorFlow.js Body Segmentation dengan MediaPipe Selfie Segmentation di browser
- Vercel untuk hosting dan cron feedback harian

## Menjalankan secara lokal

Persyaratan: Node.js `>=20.19.0` (Node 22 disarankan), npm, database PostgreSQL/Neon, dan project Supabase Storage. Variabel lingkungan dijelaskan dalam [.env.example](.env.example); jangan commit nilai rahasia.

Salin `.env.example` menjadi `.env` dan isi environment yang dibutuhkan sebelum `npm ci`, karena hook `postinstall` menjalankan Prisma CLI.

```bash
npm ci
npx prisma migrate deploy
npm run dev
```

Perintah validasi yang tersedia:

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

`npm run build` menjalankan `prisma generate` sebelum build Next.js. Migrasi produksi dijalankan dengan `npx prisma migrate deploy` atau `npm run db:migrate` setelah memastikan `DIRECT_URL` menunjuk ke database target yang benar.

## Lingkungan dan layanan

- `DATABASE_URL`: koneksi PostgreSQL untuk runtime (gunakan pooled URL Neon bila sesuai deployment).
- `DIRECT_URL`: koneksi langsung untuk Prisma migrate.
- Koneksi PostgreSQL dipaksa memakai `sslmode=verify-full` oleh helper aplikasi.
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`: konfigurasi server untuk bucket privat.
- `SUPABASE_BUCKET`: nama bucket; default `member-photos`.
- `SESSION_SECRET`: rahasia cookie admin dan enkripsi key MCP tersimpan.
- `ADMIN_PASSWORD`: password admin awal bila belum disimpan sebagai hash di tabel `Setting`.
- `SUPER_ADMIN_PASSWORD`: password super admin, berbeda dari password admin.
- `CRON_SECRET`: opsional, mengunci akses cron feedback dengan bearer token; tanpa ini route cron membutuhkan sesi admin.
- `NEXT_PUBLIC_SEGMENTER_RUNTIME` dan `NEXT_PUBLIC_SEGMENTER_MODEL_URL`: opsi runtime/model segmentasi, lihat [operasional](docs/operations.md).

## Lisensi

Hak cipta (c) 2026 Pusaka Jeumala. All Rights Reserved. Lihat [LICENSE](LICENSE).

## Catatan status deployment

Dokumentasi ini menjelaskan perilaku kode pada branch `main`. Status deploy Vercel, nilai environment produksi, serta status migrasi database produksi adalah kondisi runtime yang dapat berubah dan perlu diperiksa di dashboard masing-masing; keberhasilan build lokal tidak membuktikan migrasi produksi sudah diterapkan.
