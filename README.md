# KursaMap

**Platform navigasi adaptif berbasis crowdsourced accessibility mapping untuk pengguna kursi roda.**

> **Catatan penting:** Ini adalah **simulasi prototipe frontend-only** pada area uji sintetis (±500 m × 500 m). Tidak ada backend atau database; seluruh perubahan disimpan di `localStorage` browser (`kursamap-v1`). Interaksi multi-pengguna (konfirmasi, moderasi, perubahan waktu) disimulasikan melalui **Panel Demo**.

## Cara Menjalankan

Prasyarat: Node.js 20+ dan `pnpm`.

```bash
pnpm install
pnpm dev
```

Perintah pengujian dan build:

```bash
pnpm test          # Unit test (Vitest) pada fungsi murni perutean & verifikasi
pnpm typecheck     # Pemeriksaan TypeScript strict
pnpm lint          # ESLint
pnpm build         # Build produksi statis ke dist/
pnpm test:e2e      # E2E Playwright (membutuhkan browser Playwright terpasang)
```

## Mengubah Lokasi Area Uji & Menghasilkan Ulang Seed

Seluruh koordinat seed di `public/data/` dihitung sebagai offset meter dari titik pusat pada `src/config/area.ts`.

1. Ubah `center: { lat, lng }` dan `zoom` di `src/config/area.ts`.
2. Jalankan generator seed deterministik:

```bash
pnpm seed
```

Opsional: tentukan tanggal referensi tetap dengan `SEED_DATE=2026-12-11 pnpm seed`.

## Deploy Statis

Aplikasi menggunakan `HashRouter` sehingga tidak memerlukan konfigurasi rewrite di server.

```bash
pnpm build
```

Unggah isi folder `dist/` ke Vercel, Netlify, atau GitHub Pages. Untuk GitHub Pages pada subpath repo, sesuaikan nilai `base` di `vite.config.ts`.
