# Ukuran Kolom Tabel Fix pada Cetak Laporan Gaji — Design Spec

**Date:** 2026-11-13  
**Route:** `/dashboard/penggajian/data-gaji`  
**Files Affected:**
- `src/components/penggajian/PrintGajiReport.js` (modify)

---

## 1. Goal

Mengunci ukuran lebar kolom (`columnStyles`) dan tinggi baris pada hasil cetak PDF rekapitulasi gaji (`PrintGajiReport.js`) agar tidak ada teks pada header, isi tabel (`NO.`, `NAMA`, `TGL KONTRAK`, `JABATAN`, `JUMLAH`, `BPJS`, `TANDA TANGAN`), maupun footer yang turun baris (wrapping) secara tidak sengaja.

---

## 2. Perubahan di `src/components/penggajian/PrintGajiReport.js`

### 2.1 Proporsi Lebar Kolom Fix (`277mm` Area Cetak A4 Landscape)

1. **Mode Kelompok Kontrak (`groupByContract = true`):**
   - `no`: `10mm` (cukup untuk header `"NO."` 10pt dan 3 digit angka)
   - `nama`: `54mm`
   - `tgl_kontrak`: `21mm` (cukup untuk `"31/12/2026"` dan `"KONTRAK"`)
   - `jabatan`: `42mm`
   - `jumlah`: `27mm`
   - `bpjs_kes`: `23mm`
   - `bpjs_tk`: `29mm` (cukup untuk `"TENAGA KERJA"`)
   - `total`: `27mm`
   - `ttd1`: `22mm`
   - `ttd2`: `22mm`
   - **Total:** `277mm`

2. **Mode Standar (`groupByContract = false`):**
   - `no`: `10mm`
   - `nama`: `63mm`
   - `jabatan`: `48mm`
   - `jumlah`: `28mm`
   - `bpjs_kes`: `24mm`
   - `bpjs_tk`: `30mm`
   - `total`: `28mm`
   - `ttd1`: `23mm`
   - `ttd2`: `23mm`
   - **Total:** `277mm`

### 2.2 Titik-titik Kolom Tanda Tangan (`ttd1` & `ttd2`)
- Kurangi jumlah titik placeholder dari 20 titik (`....................`) menjadi 12 titik (`............`) sehingga `${index + 1}. ............` (~19mm pada 10pt) selalu muat 1 baris di dalam kolom `22mm`/`23mm`.

### 2.3 Auto-Fit Font pada Sel Teks Panjang (`didParseCell`) & Penguncian `tableWidth`
- Set `tableWidth: 277` pada konfigurasi `autoTable`.
- Tambahkan hook `didParseCell`:
  - Untuk sel `body` dan `head` (`colSpan === 1`), hitung lebar teks per baris terhadap lebar kolom yang ditentukan (`colWidth - horizontalPadding`).
  - Apabila teks (misal `NAMA` atau `JABATAN` yang sangat panjang >30 karakter) melebihi ruang kolom pada `10pt`, kecilkan `data.cell.styles.fontSize` secara proporsional (batas bawah `6.5pt`) sehingga teks tetap utuh 1 baris tanpa wrapping dan tanpa terpotong (`...`).

---

## 3. Verification Plan

1. Jalankan simulasi `autoTable` menggunakan script Node terhadap data panjang (`"dr. CHRISTIAN SETIAWAN Sp. JP FIHA AIFO-K"`, `"STAF JANGUM / TEKNIK ELEKTROMEDIKA"`, `"100. ............"`) dan pastikan:
   - Jumlah baris teks (`cell.text.length`) pada setiap sel `body` adalah `1`.
   - Lebar tiap kolom di halaman 1 dan halaman lanjutan konsisten persis sesuai `columnStyles`.
2. Cek sintaks `node -c src/components/penggajian/PrintGajiReport.js`.
