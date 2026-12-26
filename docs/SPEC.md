# Spesifikasi PusakaPosters

Kebijakan keamanan ada di [SECURITY.md](../SECURITY.md).

## API (`src/app/api`)

| Route | Akses |
| --- | --- |
| `member-auth/register`, `login`, `logout`, `cleanup` | publik |
| `member-auth/password` | anggota |
| `members` GET/POST | admin |
| `members/[id]` PATCH | pemilik atau admin |
| `members/[id]/status` | admin |
| `members/[id]/whatsapp`, `private/members/[id]/thumb` | pemilik atau admin |
| `members/[id]/thumb`, `members/[id]/verify` | dinonaktifkan (410) |
| `admin/login`, `logout`, `settings`, `export`, `feedback/[id]/resend` | admin |
| `admin/password`, `members/password`, `portfolio`, `portfolio/test`, `super-admin/*` | super admin |
| `session/renew`, `session/logout` | pemilik sesi |
| `feedback` | publik |
| `cron/feedback` | `CRON_SECRET` atau admin |

## Validasi anggota

| Field | Aturan |
| --- | --- |
| Nama | 3-80 karakter, diubah ke Title Case |
| Nomor | 8-15 digit, unik per kode negara |
| Gender | L / P |
| Universitas, prodi | wajib untuk akun baru, maksimal 120 |
| Quote | maksimal 120 |
| Password | 8-72 |
| Status poster | MASUK, DESAIN, SIAP, POSTING |

## Berkas

Input maksimal 25 MB di browser; unggahan maksimal 4 MB per berkas (total 4,2 MB); sisi terpanjang 1600 px.

## Sesi

30 menit, peringatan 5 menit sebelum habis.
