# Tunjangan Khusus Unit Radiologi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menambahkan pengelolaan & cetak PDF Tunjangan Khusus Pegawai Unit Radiologi (`departemen = 'RAD'`) pada tab terpisah di `/dashboard/penggajian/gapok` menggunakan tabel database baru `gaji_tunjangan_radiologi`.

**Architecture:** Tabel baru `gaji_tunjangan_radiologi` di database `sik` dengan auto-migration `ensureTable()` di endpoint REST `/api/gaji-pegawai/tunjangan-radiologi`, generator PDF `printTunjanganRadiologiReport` di `PrintGajiReport.js`, dan tab UI baru pada `src/app/dashboard/penggajian/gapok/page.js`.

**Tech Stack:** Next.js (App Router), React, MySQL (`rawQuery`), jsPDF, jspdf-autotable, Tailwind CSS.

## Global Constraints

- Tabel `gaji_tunjangan_radiologi` menggunakan `nik VARCHAR(20) CHARACTER SET latin1 COLLATE latin1_swedish_ci PRIMARY KEY` agar cocok dengan `pegawai.nik`.
- Scope pegawai unit radiologi: `p.departemen = 'RAD' AND p.stts_aktif = 'AKTIF' AND p.stts_kerja NOT IN ('POL', 'PNS')`.
- Tidak mengubah proses `Generate Gaji` atau logika Gaji Pokok yang sudah ada.
- Font PDF seragam `10pt` dan `tableWidth: 277` pada kertas A4 Landscape.

---

### Task 1: SQL Schema & Backend API (`/api/gaji-pegawai/tunjangan-radiologi`)

**Files:**
- Create: `database/create_gaji_tunjangan_radiologi_table.sql`
- Create: `src/app/api/gaji-pegawai/tunjangan-radiologi/route.js`

- [ ] **Step 1:** Buat file SQL `database/create_gaji_tunjangan_radiologi_table.sql`.
- [ ] **Step 2:** Buat `src/app/api/gaji-pegawai/tunjangan-radiologi/route.js` dengan `ensureTable()`, `GET`, dan `POST` (validasi auth `getUser()`, validasi `nik` dan `tunjangan >= 0`, upsert ke `gaji_tunjangan_radiologi`).
- [ ] **Step 3:** Uji query pembuatan tabel, `GET`, dan upsert `POST` pada DB `sik`.

### Task 2: PDF Report Generator (`PrintGajiReport.js`)

**Files:**
- Modify: `src/components/penggajian/PrintGajiReport.js`

- [ ] **Step 1:** Tambahkan export `printTunjanganRadiologiReport(bulan, tahun)` di `src/components/penggajian/PrintGajiReport.js`.
- [ ] **Step 2:** Fetch `/api/gaji-pegawai/tunjangan-radiologi`, render A4 Landscape 10pt, kop RS, judul `TUNJANGAN KHUSUS UNIT RADIOLOGI`, tabel 7 kolom total lebar `277mm`, baris `TOTAL`, dan blok tanda tangan Karumkit & Bendahara.
- [ ] **Step 3:** Verifikasi sintaks file dengan `node -c`.

### Task 3: UI Tab Tunjangan Khusus Radiologi (`/dashboard/penggajian/gapok/page.js`)

**Files:**
- Modify: `src/app/dashboard/penggajian/gapok/page.js`

- [ ] **Step 1:** Tambah tab switcher `Gaji Pokok Pegawai` vs `Tunjangan Khusus Radiologi`.
- [ ] **Step 2:** Tambah state, fetch `/api/gaji-pegawai/tunjangan-radiologi`, KPI summary strip, tabel desktop + kartu mobile, dialog Edit Tunjangan Khusus, dan dialog Cetak Rekap Tunjangan.
- [ ] **Step 3:** Verifikasi sintaks JSX.

### Task 4: Verifikasi & Knowledge Graph Update

- [ ] **Step 1:** Jalankan script verifikasi database & query end-to-end, lalu bersihkan script sementara.
- [ ] **Step 2:** Commit perubahan dan jalankan `graphify update .`.
