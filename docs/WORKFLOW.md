# Setup, deployment, dan pemeliharaan

## Prasyarat

- Node.js 20.19+ (22 disarankan) dan npm.
- PostgreSQL yang didukung Prisma 7 (saat deployment menggunakan Neon), project Supabase, serta project Vercel.
- File environment lokal berasal dari `.env.example`; jangan salin secret ke dokumentasi, issue, log, atau browser.

## Setup lokal

1. Isi `DATABASE_URL` dengan koneksi runtime dan `DIRECT_URL` dengan koneksi langsung untuk migrasi.
2. Isi `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` di environment server. Bucket privat default bernama `member-photos` dan dibuat/diperiksa aplikasi saat akses Storage.
3. Isi `SESSION_SECRET`, `ADMIN_PASSWORD`, dan `SUPER_ADMIN_PASSWORD` dengan nilai acak/rahasia yang berbeda sesuai perannya.
4. Pasang dependency, terapkan migrasi, lalu mulai server:

```bash
npm ci
npx prisma migrate deploy
npm run dev
```

`npm install`/`npm ci` menjalankan `postinstall`, termasuk generate Prisma Client dan menyalin aset MediaPipe yang dibutuhkan ke `public/mediapipe/`.

## Perintah pemeriksaan

```bash
npm test                 # suite Node test melalui tsx --test
npm run typecheck        # tsc --noEmit
npm run lint             # ESLint pada src
npm run build            # generate Prisma Client + optimized Next.js production build
```

Lint saat ini dapat melaporkan warning React hooks/unused directive. Catat jumlah aktual dari hasil run; jangan mengklaim lint bersih hanya karena tidak ada error.

## Deployment Vercel

1. Hubungkan repository dan pastikan framework Next.js serta region sesuai konfigurasi repo (`sin1`).
2. Tambahkan environment dari `.env.example` ke environment Vercel yang tepat. Secret runtime untuk Storage dan password harus server-only, tanpa prefix `NEXT_PUBLIC_`.
3. Sebelum migrasi, periksa bahwa `DIRECT_URL` menunjuk ke database production yang dimaksud dan bukan branch/preview Neon. Jangan menempelkan URL koneksi penuh ke log/chat.
4. Terapkan migrasi terurut ke target yang sudah diverifikasi: `npx prisma migrate deploy`.
5. Deploy/merge aplikasi, lalu periksa status deployment dan smoke test halaman serta alur autentikasi. Build lokal hijau tidak membuktikan migrasi atau environment production benar.
6. Pastikan cron feedback menerima `CRON_SECRET` bila endpoint tidak seharusnya bergantung pada sesi admin.

Migrasi yang ada saat pembaruan dokumen ini: `0001_init`, `0002_feedback_portfolio`, `0003_member_accounts`, `0004_registration_analytics`, `0005_member_education`. Selalu baca file SQL dan status target sebelum menjalankan migrasi.

## Konfigurasi operasional

- `DATABASE_URL` digunakan Prisma adapter di runtime. Helper menambahkan `sslmode=verify-full`; pastikan sertifikat/hostname database cocok.
- `DIRECT_URL` dibaca `prisma.config.ts` oleh Prisma CLI untuk migrasi.
- `SUPABASE_BUCKET` opsional; default `member-photos`. Bucket harus private dan hanya memuat WebP/PNG sesuai pemeriksaan aplikasi.
- `ADMIN_PASSWORD` dipakai sebagai bootstrap selama hash admin belum disimpan di `Setting`. Setelah password diubah, hash di database menjadi sumber utama.
- `SUPER_ADMIN_PASSWORD` mengamankan area Super Admin, dan terpisah dari akun admin.
- `SESSION_SECRET` digunakan untuk JWT admin dan turunan kunci enkripsi API key MCP. Rotasi secret membuat key MCP tersimpan tidak dapat didekripsi dan perlu dimasukkan ulang; sesi lama juga tidak lagi valid.
- Pendaftaran anggota dibatasi 20 request valid per IP per jam di DB. Login dibatasi per kombinasi IP/nomor serta IP; lihat route auth untuk nilai aktual. Ini tidak menggantikan pemantauan abuse.
- `NEXT_PUBLIC_SEGMENTER_RUNTIME` default `mediapipe`; `tfjs` dapat dipilih untuk runtime TF.js. `NEXT_PUBLIC_SEGMENTER_MODEL_URL` opsional untuk model yang di-host sendiri saat runtime tfjs.
- Cron di `vercel.json` memanggil `/api/cron/feedback` sekali sehari. Jadwal dinyatakan dalam UTC oleh Vercel.

## Foto, ekspor, dan backup

- Database hanya menyimpan metadata anggota, hash password/sesi, status, dan path objek. Foto berada di bucket Supabase privat.
- Foto original disimpan sebagai WebP; PNG hasil cutout dipertahankan sebagai PNG alpha. Foto lama dapat memiliki record/path lama sesuai migrasi/riwayat aplikasi.
- Ekspor Galeri memerlukan admin. CSV tunggal dan `anggota.csv` di root ZIP berisi data anggota, path dan tautan `wa.me` yang dibentuk dari digit nomor.
- ZIP dibangun di browser dari signed URL Supabase, sehingga keberhasilan bergantung pada URL yang masih valid, koneksi klien, dan CORS Supabase.
- Atur backup PostgreSQL/Neon dan pemulihan objek Supabase secara terpisah. Ekspor CSV/ZIP berguna untuk kerja desain tetapi bukan backup penuh aplikasi/database.

## Perubahan skema

1. Perbarui `prisma/schema.prisma` dan tambahkan migrasi SQL baru di `prisma/migrations/`.
2. Jalankan `npx prisma migrate deploy` terhadap database development/test yang benar.
3. Regenerate client (`npx prisma generate`, biasanya sudah pada build) dan perbarui test serta dokumentasi.
4. Setelah review dan checks PR selesai, operator memastikan `DIRECT_URL` production benar sebelum menjalankan migrasi production.

## Pemeriksaan insiden

- Bedakan status check warning dari error koneksi/query. Ambil log dan request ID tanpa menampilkan cookie, password, connection string, service-role key, atau API key.
- Untuk error schema seperti kolom hilang, bandingkan `prisma migrate status` dan migrasi yang diterapkan pada database yang dipakai deployment.
- Untuk foto yang gagal, cek respons Storage, konfigurasi private bucket, MIME, ukuran, dan keberadaan object/path; jangan membuat bucket public sebagai workaround.
- Untuk sesi kedaluwarsa, baca sesi harus tetap menolak akses; penghapusan cookie dilakukan melalui route cleanup, bukan saat render Server Component.

## Data anggota palsu atau dihapus

Perubahan/penghapusan record anggota dapat memiliki dampak privasi, relasi, dan objek Storage. Pilih record memakai UUID setelah memverifikasi identitas; jangan menghapus berdasarkan nama saja bila nama tidak unik. Periksa path foto dan tabel terkait, buat backup/ekspor yang sesuai kebijakan, lalu hapus objek privat serta record melalui mekanisme aplikasi atau SQL transaksional yang sudah ditinjau. Jangan pernah menghapus seluruh tabel untuk menangani beberapa record.

## Alur branch dan pull request

Ikuti [AGENTS.md](../AGENTS.md). Belum ada CI di GitHub Actions; hanya Dependabot.
