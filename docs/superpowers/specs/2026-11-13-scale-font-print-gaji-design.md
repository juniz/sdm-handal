# Penyesuaian Skala Font 10pt pada Cetak Laporan Gaji — Design Spec

**Date:** 2026-11-13  
**Route:** `/dashboard/penggajian/data-gaji`  
**Files Affected:**
- `src/components/penggajian/PrintGajiReport.js` (modify)

---

## 1. Goal

Mengecilkan ukuran font pada hasil cetak laporan rekapitulasi gaji (`PrintGajiReport.js`) dari `12pt` menjadi `10pt` di seluruh bagian dokumen agar tampilan tabel dan teks tidak terlihat penuh/sesak di kertas A4 Landscape.

---

## 2. Perubahan di `src/components/penggajian/PrintGajiReport.js`

Seluruh nilai ukuran font `12` diubah menjadi `10`:
1. **Header & Kop Halaman (`addPageHeader`):**
   - Teks kop instansi, judul laporan, dan sub-label `TMT KONTRAK`: `pdf.setFontSize(10)`.
2. **Konfigurasi `autoTable`:**
   - `headStyles.fontSize`: `10`
   - `bodyStyles.fontSize`: `10`
   - `footStyles.fontSize`: `10`
   - Definisi array `foot` (`JUMLAH DIPINDAHKAN` & kolom nilai): `fontSize: 10`
   - Hook `willDrawCell` (baris footer `TOTAL` / `JUMLAH DIPINDAHKAN` & nominal): `data.cell.styles.fontSize = 10`
   - Hook `didDrawPage` (header halaman lanjutan & baris `JUMLAH PINDAHAN`): `pdf.setFontSize(10)`
3. **Blok Tanda Tangan Pejabat:**
   - Teks Mengetahui, Kepala Rumah Sakit + NRP, dan Bendahara Pengeluaran + NIP: `pdf.setFontSize(10)`.
   - Nomor urut kecil di dalam kotak tanda tangan digital (`pdf.setFontSize(7)`) tetap `7pt`.

---

## 3. Verification Plan

1. Cek sintaks file `src/components/penggajian/PrintGajiReport.js` dengan `node -c`.
2. Pastikan tidak ada lagi `fontSize: 12` atau `setFontSize(12)` di `PrintGajiReport.js`.
3. Cetak laporan gaji dari `/dashboard/penggajian/data-gaji` dan pastikan teks proporsional serta tidak berhimpitan di dalam kolom.
