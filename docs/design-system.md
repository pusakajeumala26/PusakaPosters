# Sistem desain dan PWA

Dokumen ini mendeskripsikan UI saat ini berdasarkan `src/app/globals.css`, komponen React, dan manifest. Perubahan visual sebaiknya menggunakan token dan komponen yang ada sebelum menambah pola baru.

## Arah visual

- Mobile-first, ditujukan untuk penggunaan PWA portrait; desktop memperoleh sidebar dan grid yang lebih lebar.
- Mode gelap menggunakan latar dasar hitam murni (`#000`) dengan panel gelap, teks terang, garis pembatas redup, dan aksen biru.
- Mode terang memakai latar pale abu-biru dan panel putih, teks arang, serta aksen biru.
- Aksen biru digunakan pada tombol utama, tautan aktif, indikator progres, dan highlight. Latar memiliki lapisan radial biru beranimasi yang dipertahankan pada kedua tema dengan intensitas yang disesuaikan.
- Logo merek Pusaka Jeumala disimpan di `public/brand/`; ikon PWA berada di `public/icons/`.
- Typeface Geist Sans dan Geist Mono dipasang melalui layout aplikasi.

## Tema

`ThemeSwitcher` menggunakan komponen `ThemeToggler` dari Animate UI. Preferensi `system`, `light`, atau `dark` disimpan pada `localStorage` dengan key `pusaka-theme`. Preferensi sistem mengikuti `prefers-color-scheme` dan sinkron terhadap perubahan OS. Skrip awal di layout menerapkan tema sebelum hydration untuk mengurangi kilatan tema yang salah.

Token semantik CSS inti berada di bagian tema `globals.css`: `--ink`, `--mute`, `--line`, `--field`, `--soft`, `--soft-2`, `--paper`, `--blue`, `--blue-pale`, dan warna scrollbar. Bila warna komponen perlu diperbarui, utamakan token tersebut; gunakan aturan override tema hanya untuk elemen yang memang memerlukan treatment khusus.

## Pola komponen

- Komponen `Skeleton` dan route-level `loading.tsx` memberi placeholder pada navigasi/permintaan server.
- Kartu daftar menggunakan radius besar, outline tipis, dan state interaktif yang jelas. Kartu foto terpilih memakai checkmark pada pojok kanan atas dan bayangan hitam lembut tanpa outline biru yang dominan.
- Tombol utama memakai aksen biru/gradasi; tombol sekunder menggunakan surface/outline netral.
- Modal dan drawer menggunakan fokus terkelola, Escape, scrim, dan penguncian interaksi latar melalui utilitas dialog/presence.
- Form harus memiliki label eksplisit, petunjuk kesalahan, state loading, dan target sentuh yang sesuai perangkat seluler.
- Reduced motion dan transisi harus tetap nyaman; jangan mengandalkan warna saja untuk menunjukkan status.

## Responsivitas

- Breakpoint shell desktop adalah `1024px`. Di bawahnya sidebar menjadi drawer dan navigasi anggota berpindah ke bottom bar.
- Konten galeri menggunakan grid adaptif; tombol unduh/aksi harus tetap dapat dijangkau pada lebar ponsel.
- Beri padding bawah pada konten anggota agar bottom navigation/FAB tidak menutup kontrol terakhir.
- Desktop tetap didukung, tetapi prioritas layout dan ukuran interaksi adalah PWA mobile.

## Upload dan performa UI

- Modul segmentasi foto dimuat dinamis saat diperlukan, bukan di bundle awal. Browser memproses penghapusan latar; kegagalan segmentasi tetap memungkinkan foto asli diunggah.
- Tampilkan progres tahap pemrosesan/unggah dan thumbnail pratinjau. Hindari memuat foto besar eager pada daftar panjang.
- Daftar admin memakai placeholder skeleton saat menunggu data dan foto privat dimuat melalui endpoint thumbnail atau signed URL sesuai use case.
- Galeri dapat merakit ZIP di browser memakai JSZip dan membatasi konkruensi fetch foto; ZIP memasukkan manifest CSV di root.

## Seleksi galeri

Kartu foto mendukung pilih/batal pilih melalui tap. Kartu terpilih menampilkan checkmark kontras di lingkaran kanan atas, dengan `box-shadow` hitam lembut. Jangan menambahkan hard-shadow offset atau border biru sebagai indikator seleksi; state harus tetap dapat dikenali oleh teknologi bantu.

## PWA dan cache offline

Manifest `src/app/manifest.ts` menetapkan nama PusakaPosters, orientasi portrait, display standalone, ikon 192/512, dan maskable icon. Instalasi tersedia dari menu **Lainnya**. Untuk iOS Safari, UI memberi langkah manual Bagikan → Tambahkan ke Layar Utama.

Service worker hanya terdaftar pada production. Ia meng-cache halaman offline dan aset shell/model segmentasi; navigasi mencoba jaringan dahulu. API, data admin, signed URL, thumbnail, dan foto tidak boleh dimasukkan cache. Naikkan `VERSION` di `public/sw.js` saat kebijakan/aset cache berubah agar cache lama dibuang.

## Aksesibilitas

Gunakan semantic HTML, label kontrol, `aria-label` untuk tombol ikon, indikator fokus terlihat, dialog dengan judul, dan status proses melalui live region. Verifikasi kontras kedua tema dan navigasi keyboard pada perubahan UI.
