# Checkpoint - PusakaPosters

Tanggal: 2026-12-26. Status: **ditangguhkan**. Commit acuan `main`: 97b5411.

## Cara melanjutkan

1. `git clone https://github.com/pusakajeumala26/PusakaPosters.git`
2. Salin berkas dari backup lokal (folder `_Archive/PusakaApps/PusakaPosters/`) ke hasil clone dengan path relatif yang sama.
3. Ikuti [WORKFLOW.md](WORKFLOW.md).
4. Kerjakan GitHub Issues `[Langkah NN]` sesuai urutan.

## Berkas di backup lokal (hanya nama)

- `.env`, `.env.local`, `desktop.ini`
- `.agents/`, `.vercel/`
- `graphify-out/` (tanpa cache), `tests/fixtures-local/`
- `public/brand/index.html` (sengaja tidak dipublikasikan)

Backup bersama: data peserta di `.Data/` (spreadsheet, foto, dua script PowerShell) dan git bundle semua repo di `_bundles/`. Integritas: `MANIFEST.sha256.txt` (SHA-256).

Tidak di-backup, bisa dibuat ulang: `node_modules`, `.next`, `src/generated`, `public/mediapipe` (`npm ci`).

## Sudah selesai

- Fitur di [PRD.md](PRD.md).
- `typecheck` lulus, 69 test lulus, lint 0 error (14 peringatan).
- Stash disimpan di branch `archive/*`.

## Belum selesai / belum diverifikasi

- `build` belum diverifikasi.
- `tests/settings.test.ts` dan `tests/thumb.test.ts` tidak termasuk dalam script `npm test`.
- Env, migrasi, dan perilaku produksi belum diverifikasi.
- PR Dependabot dibiarkan terbuka.
