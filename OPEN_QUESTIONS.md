# OPEN_QUESTIONS.md — Pertanyaan Terbuka untuk Pemilik Proyek

Hal-hal berikut memakai nilai placeholder hingga dikonfirmasi oleh pemilik proyek (mengacu pada PRD bagian 14):

1. **Koordinat area uji (`src/config/area.ts`):**
   - Sudah dikonfirmasi oleh pemilik proyek: kawasan sekitar Universitas Brawijaya, Malang (`-7.9525, 112.6139`, `zoom: 16.3`). Dapat diubah kapan saja lalu jalankan `pnpm seed`.
2. **Validasi angka ambang aksesibilitas (`src/config/accessibility.ts`):**
   - Apakah ambang kemiringan (`slopeSoftPct`, `slopeHardPct`), lebar minimum (`minWidthCm`, `preferredWidthCm`), serta bobot penalti sudah sesuai dengan regulasi resmi (mis. Permen PUPR No. 14 Tahun 2017)?
3. **Penggantian data seed dengan data survei nyata:**
   - Apakah ke depan data sintetis di `public/data/` akan digantikan oleh hasil survei lapangan (mengikuti skema tipe di PRD 5.1)?
4. **Aset logo resmi:**
   - Sudah dibuat dan dipasang di `public/logo.jpg` (header dan favicon). Dapat diganti kapan saja dengan menimpa file tersebut.
