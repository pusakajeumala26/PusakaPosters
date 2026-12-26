# PRD PusakaPosters

## Tujuan

PWA bagi anggota untuk mengelola profil dan foto pribadi, dan bagi panitia untuk mengelola direktori foto serta progres poster.

## Peta halaman dan alur

### Navigasi

`src/components/AppShell.tsx` menjadi shell navigasi responsif. Di layar lebar terdapat sidebar. Pada viewport lebih kecil sidebar menjadi drawer. Bagian bawah sidebar merangkum tema, instalasi PWA, keluar/kunci sesi, dan kontak pengurus dalam menu **Lainnya**. Anggota mendapat bottom navigation Beranda, Aktivitas, tombol tengah untuk edit profil/foto, Profil, dan Feedback.

### Peta route

| Route | Pengunjung | Anggota | Admin / super admin |
| --- | --- | --- | --- |
| `/` | Form pendaftaran sebagai tampilan awal; dapat beralih ke login | Dashboard profil pribadi | Dashboard admin dengan statistik |
| `/aktivitas` | Form akses anggota | Status dan perkembangan poster anggota sendiri | Tidak digunakan sebagai halaman admin |
| `/profil` | Form akses anggota | Profil pribadi dan edit; `?edit=1` langsung membuka edit | Tidak digunakan sebagai halaman admin |
| `/masukan` | Form feedback publik | Form feedback publik | Form feedback publik |
| `/galeri` | Gerbang login admin | Gerbang login admin | Galeri seluruh foto, seleksi dan unduh ZIP/CSV |
| `/status` | Gerbang login admin | Gerbang login admin | Papan status poster anggota |
| `/feedback` | Gerbang login admin | Gerbang login admin | Daftar feedback dan status pengiriman |
| `/pengaturan` | Gerbang login admin | Gerbang login admin | Nama leting, target, tenggat, buka/tutup pendaftaran/upload, dan ekspor |
| `/super-admin/mcp` | Gerbang super admin | Gerbang super admin | Koneksi portfolio MCP dan antrean feedback |
| `/super-admin/security` | Gerbang super admin | Gerbang super admin | Reset password admin dan password anggota |
| `/offline` | Bantuan saat navigasi offline | Sama | Sama |

Admin diarahkan secara pengalaman ke dashboard `/`; akses halaman admin tetap dilindungi di server. Super-admin adalah gerbang izin tambahan bagi route Super Admin; sesi admin biasa tidak cukup untuk mengaksesnya.

### Pendaftaran anggota

1. `/` menampilkan pendaftaran; tautan **Sudah punya akun? Masuk** mengganti form menjadi login.
2. Pendaftar memasukkan nama, negara/nomor telepon, gender, universitas, prodi, quote opsional, password, dan foto profil.
3. Universitas dan prodi wajib untuk akun baru. Foto harus foto diri yang pengguna berhak pakai; form menjelaskan format dan batas ukuran.
4. Browser memberi progres pemrosesan foto. Setelah sukses, anggota masuk ke akun baru.
5. Pendaftaran dapat ditutup admin dari Pengaturan. Saat ditutup, API juga menolak pendaftaran.

Pendaftaran tidak menggunakan kode undangan. Anggota lama dapat login dengan nomor telepon dan password yang terdaftar; field pendidikan yang sebelumnya kosong dapat diisi dari edit profil.

### Alur peran

#### Anggota

- Beranda memperlihatkan profil milik sendiri.
- Aktivitas memperlihatkan status poster akun sendiri.
- Profil memperlihatkan data kontak, pendidikan, foto, tanggal bergabung, dan aksi edit/ganti password.
- FAB di bottom bar membuka edit profil/foto. Perubahan profil tetap memerlukan sesi pemilik.
- Sesi kedaluwarsa menampilkan modal pengingat 5 menit sebelumnya. Tombol perpanjang memperbarui sesi 30 menit lagi; logout menutup sesi.

#### Admin

- Beranda menampilkan total anggota, upload hari ini, login berhasil hari ini, chart tren 14 hari, dan maksimal tujuh upload terbaru.
- Galeri menampilkan foto seluruh anggota. Admin dapat memilih sebagian/semua foto, mengunduh ZIP dengan foto serta `anggota.csv`, atau mengunduh CSV anggota.
- CSV mengandung data nama, universitas, prodi, gender, kode negara, nomor berformat teks, hyperlink WhatsApp, quote, status, waktu WIB, dan path storage. Unduhan hanya tersedia setelah pemeriksaan admin.
- Status Poster mendukung pemantauan/perubahan status per anggota.
- Pengaturan mencakup nama leting, target, tenggat, buka/tutup pendaftaran/upload, ekspor CSV, dan ekspor ZIP foto beserta CSV.
- Feedback mengelola antrean feedback dan mengirim ulang baris yang sesuai.

#### Super admin

- MCP Server mengatur URL dan API key terenkripsi, menyambung/memutus koneksi, tes health/auth/tool, dan melihat status antrean.
- Security mengatur password admin dan reset password anggota. Reset membuat password sementara acak yang hanya ditampilkan sekali; anggota dapat mengganti password sendiri di Profil.
- Mengunci super admin menghapus sesi super admin tanpa mengubah sesi admin.

### Batas privasi yang terlihat di UI

Pesan pendaftaran/profil menerangkan bahwa profil dan foto anggota bersifat privat; anggota melihat miliknya sendiri dan admin/panitia dapat mengakses data untuk operasional desain. Admin tetap dapat melihat seluruh data sesuai kebutuhan platform.

## Definisi "rilis publik"

Orang lain dapat clone, mengisi env sendiri, menjalankan, dan memakai aplikasi dengan aman: setup bersih berhasil; lint, test, dan build lulus; tidak ada celah keamanan/privasi yang diketahui; ada CI; dokumen sesuai kode. Sisa pekerjaan dilacak di GitHub Issues berjudul `[Langkah NN]`.
