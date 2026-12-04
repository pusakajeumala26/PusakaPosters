# Keamanan dan privasi

## Model akses

- Anggota hanya membaca dan mengubah profil/foto akunnya sendiri. Galeri seluruh anggota, direktori, status, dashboard admin, dan ekspor memerlukan sesi admin yang diverifikasi di server.
- Fitur Super Admin memakai password dan sesi tersendiri untuk pengaturan MCP serta tindakan sensitif pada kredensial.
- Pendaftaran terbuka dapat dimatikan oleh admin. Saat aktif, endpoint membatasi 20 form dengan validasi awal yang lolos per IP per jam; login memiliki throttle per nomor/IP. Counter autentikasi disimpan di PostgreSQL agar berlaku lintas instance.
- Tidak ada password plaintext atau tabel untuk melihat password anggota. Password disimpan sebagai bcrypt hash. Super admin dapat mereset akun dengan membuat password sementara acak yang hanya ditampilkan sekali; anggota dapat mengganti password sendiri dengan password saat ini.

## Sesi dan cookie

- Cookie anggota berisi token opaque acak; hanya SHA-256 digest yang disimpan di database.
- Cookie admin/super admin adalah JWT HS256 dengan role yang berbeda. Semua jenis sesi berdurasi maksimum 30 menit.
- UI memperingatkan saat sisa waktu 5 menit dan menawarkan perpanjang atau logout. Server menolak sesi yang sudah kedaluwarsa meskipun cookie masih terkirim.
- Cookie memakai `httpOnly`, `sameSite=lax`, path `/`, dan `secure` di production. Operasi tulis/penghapusan cookie hanya dilakukan di Route Handler/Server Action yang diizinkan.
- Logout dan reset/ganti password mencabut sesi yang terkait sesuai jenis akun.

## Foto dan penyimpanan

- Bucket Supabase harus privat; `SUPABASE_SERVICE_ROLE_KEY` hanya dipakai server dan jangan pernah diekspos ke client.
- Galeri hanya dapat dilihat admin. Profil anggota hanya memuat foto miliknya. Foto dibaca melalui pemeriksaan otorisasi, thumbnail privat `no-store`, atau signed URL berumur terbatas sesuai alurnya.
- File divalidasi ulang dengan Sharp berdasarkan format, ukuran, dimensi, dan jumlah frame. Original dinormalisasi ke WebP; hasil cutout disimpan sebagai PNG dengan alpha. Metadata gambar tidak dipertahankan ketika konversi dilakukan.
- Foto tidak disimpan sebagai binary dalam PostgreSQL. Database menyimpan path Supabase.
- Service worker tidak menyimpan foto, thumbnail, route API, atau halaman privat di cache offline.
- Ketika foto diperbarui, helper mengatur urutan upload, perubahan DB, dan kompensasi agar kegagalan tidak menghapus file lama yang masih direferensikan.

## Aplikasi web dan database

- Route mutasi memeriksa same-origin; input form/JSON divalidasi server-side.
- Prisma menggunakan parameterisasi query untuk API umum. Raw SQL dashboard dibatasi pada query tetap dengan nilai tanggal sebagai parameter.
- URL PostgreSQL dipaksa `sslmode=verify-full` dan harus memiliki hostname/sertifikat yang sesuai.
- Data feedback publik memiliki consent dan honeypot, dibatasi ukuran/format foto, dan disimpan lebih dahulu sebelum sync eksternal.
- CSV menetralkan input yang dapat menjadi formula spreadsheet. Kolom WhatsApp menggunakan formula yang hanya dibangun dari kode negara dan digit nomor yang dinormalisasi.
- ZIP/CSV adalah data sensitif; endpoint ekspor memerlukan admin dan respons tidak disimpan cache. Jangan membagikan arsip ke kanal publik.

## Secret dan konfigurasi

- `SESSION_SECRET`, `ADMIN_PASSWORD`, `SUPER_ADMIN_PASSWORD`, database URL, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, dan API key MCP merupakan rahasia. Jangan commit `.env`, menaruh secret pada variabel `NEXT_PUBLIC_*`, menyertakan nilai dalam screenshot/log, atau menempelkannya di tiket publik.

API key MCP dienkripsi AES-256-GCM dengan kunci turunan dari `SESSION_SECRET`; key tidak dikembalikan ke browser, hanya empat karakter terakhir yang ditampilkan. Jika `SESSION_SECRET` dirotasi, key MCP tersimpan harus dimasukkan ulang.

## Respons insiden

Untuk anggota yang meminta penghapusan/koreksi data atau melaporkan foto yang diunggah tanpa izin:

1. Konfirmasi record yang tepat lewat UUID/nomor kontak yang diverifikasi, bukan nama saja.
2. Batasi akses atau nonaktifkan pendaftaran bila ada penyalahgunaan aktif.
3. Hapus/ubah record melalui prosedur terkontrol dan hapus objek Storage terkait. Periksa signed URL yang telah diterbitkan (URL lama valid sampai kedaluwarsa) dan log/cache terkait.
4. Dokumentasikan waktu, record/path yang terdampak, tindakan, dan hasil tanpa menyimpan salinan foto yang tidak diperlukan.
5. Bila ada dugaan akses tidak sah, rotasi kredensial yang terdampak, audit sesi dan log, serta beritahu pengurus sesuai kewajiban organisasi.

Jangan menjalankan `TRUNCATE` atau penghapusan tabel untuk menghapus beberapa anggota. Ekspor/backup juga mengandung data pribadi dan harus dibatasi.

## Melaporkan kerentanan

Jangan membuat issue publik untuk kerentanan keamanan. Gunakan **Report a vulnerability** pada tab **Security** repositori GitHub dan sertakan langkah reproduksi, dampak, versi terdampak, serta mitigasi jika diketahui.

## Versi yang didukung

Hanya versi terbaru pada branch `main` yang didukung untuk pembaruan keamanan.
