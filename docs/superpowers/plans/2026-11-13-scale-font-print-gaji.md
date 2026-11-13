# Penyesuaian Skala Font 10pt pada Cetak Laporan Gaji Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mengubah ukuran font pada `src/components/penggajian/PrintGajiReport.js` dari `12pt` menjadi `10pt` agar hasil cetak tidak terlihat penuh.

**Architecture:** Modifikasi langsung nilai literal `fontSize: 12` dan `pdf.setFontSize(12)` pada `PrintGajiReport.js` menjadi `10`.

**Tech Stack:** JavaScript, jsPDF, jspdf-autotable.

## Global Constraints

- Semua deklarasi ukuran font `12` di `src/components/penggajian/PrintGajiReport.js` diubah menjadi `10`.
- Nomor urut kecil tanda tangan (`pdf.setFontSize(7)`) tetap `7`.
- Tidak menambah konfigurasi/abstraksi baru.

---

### Task 1: Ubah Ukuran Font dari 12pt ke 10pt di `PrintGajiReport.js`

**Files:**
- Modify: `src/components/penggajian/PrintGajiReport.js:97,106,112,361,368,382,396,500,542,568-572,580,601,612,616,627`

**Interfaces:**
- Consumes: `printGajiReport(bulan, tahun, jenis, departemen, groupByContract)`
- Produces: Dokumen PDF dengan ukuran font 10pt di kop, judul, tabel, dan blok tanda tangan.

- [ ] **Step 1: Cek kemunculan `12` terkait font di `PrintGajiReport.js`**

Jalankan: `grep -n "FontSize(12)\|fontSize: 12" src/components/penggajian/PrintGajiReport.js`  
Expected: Daftar baris yang masih menggunakan ukuran font 12.

- [ ] **Step 2: Ganti ukuran font `12` menjadi `10` di `PrintGajiReport.js`**

Ubah seluruh `pdf.setFontSize(12)` menjadi `pdf.setFontSize(10)` dan `fontSize: 12` / `styles.fontSize = 12` menjadi `10`.

- [ ] **Step 3: Verifikasi tidak ada lagi font 12 dan cek sintaks**

Jalankan: `grep -c "FontSize(12)\|fontSize: 12\|fontSize = 12" src/components/penggajian/PrintGajiReport.js || true`  
Expected: `0`  
Jalankan: `node -c src/components/penggajian/PrintGajiReport.js`  
Expected: Exit code `0` tanpa error.

- [ ] **Step 4: Commit perubahan**

```bash
git add src/components/penggajian/PrintGajiReport.js
git commit -m "style(penggajian): scale down print gaji report font size from 12pt to 10pt"
```
