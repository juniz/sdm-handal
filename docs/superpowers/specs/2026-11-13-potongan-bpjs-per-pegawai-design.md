# Potongan BPJS Individual per Pegawai (Hapus Setting Global) — Design Spec

**Date:** 2026-11-13  
**Route:** `/dashboard/penggajian/data-gaji`  
**Files Affected:**
- `src/components/penggajian/PenggajianSettingsModal.jsx` (modify)
- `src/app/api/penggajian-settings/route.js` (modify)
- `src/app/api/gaji-pegawai/mapping/route.js` (modify)
- `src/components/penggajian/MappingJenisModal.jsx` (modify)
- `src/app/api/gaji-pegawai/print/route.js` (modify)
- `src/components/penggajian/PrintGajiReport.js` (modify)
- `src/app/api/gaji/route.js` (modify)

---

## 1. Goal

Menghapus pengaturan nominal global BPJS Kesehatan dan BPJS Ketenagakerjaan dari modal Pengaturan (`PenggajianSettingsModal.jsx`), dan menggantinya dengan nominal potongan BPJS yang fleksibel per pegawai. Nominal BPJS tiap pegawai disimpan di tabel `gaji_pegawai_mapping` dan dapat diatur langsung melalui modal Mapping (`MappingJenisModal.jsx`), sehingga laporan cetak rekapitulasi gaji, slip gaji, dan kartu tanda tangan gaji menggunakan potongan BPJS yang akurat per individu.

---

## 2. Database Schema (`gaji_pegawai_mapping`)

Menambahkan 2 kolom baru pada tabel `gaji_pegawai_mapping`:
```sql
ALTER TABLE gaji_pegawai_mapping 
ADD COLUMN IF NOT EXISTS bpjs_kesehatan DECIMAL(15,2) NOT NULL DEFAULT 0.00,
ADD COLUMN IF NOT EXISTS bpjs_ketenagakerjaan DECIMAL(15,2) NOT NULL DEFAULT 0.00;
```
Dijalankan otomatis oleh helper `ensureTables()` pada endpoint `/api/gaji-pegawai/mapping/route.js`.

---

## 3. Backend API

### 3.1 `src/app/api/penggajian-settings/route.js`
- Hapus pembacaan dan update kolom `bpjs_kesehatan_nominal` & `bpjs_ketenagakerjaan_nominal`.
- Hanya mengelola data pejabat: `karumkit_nama`, `karumkit_pangkat`, `karumkit_nip`, `bendahara_nama`, `bendahara_pangkat`, `bendahara_nip`.

### 3.2 `src/app/api/gaji-pegawai/mapping/route.js`
- **`GET`**:
  Tambahkan field ke `SELECT`:
  - `COALESCE(gpm.bpjs_kesehatan, 0) as bpjs_kesehatan`
  - `COALESCE(gpm.bpjs_ketenagakerjaan, 0) as bpjs_ketenagakerjaan`
- **`POST`**:
  Dukung action:
  - `set_bpjs`: `{ action: "set_bpjs", nik, bpjs_kesehatan, bpjs_ketenagakerjaan }`
    - Update/insert nominal BPJS per pegawai (`INSERT INTO gaji_pegawai_mapping (nik, bpjs_kesehatan, bpjs_ketenagakerjaan) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE bpjs_kesehatan = VALUES(bpjs_kesehatan), bpjs_ketenagakerjaan = VALUES(bpjs_ketenagakerjaan)`).
  - `set_bpjs_bulk`: `{ action: "set_bpjs_bulk", nik_list: [...], bpjs_kesehatan, bpjs_ketenagakerjaan }`
    - Update nominal BPJS untuk banyak NIK sekaligus.

### 3.3 `src/app/api/gaji-pegawai/print/route.js`
- Tambahkan field ke `SELECT`:
  - `COALESCE(gpm.bpjs_kesehatan, 0) as bpjs_kesehatan`
  - `COALESCE(gpm.bpjs_ketenagakerjaan, 0) as bpjs_ketenagakerjaan`

### 3.4 `src/app/api/gaji/route.js`
- `LEFT JOIN gaji_pegawai_mapping gpm ON gp.nik = gpm.nik`.
- Kembalikan `bpjs_kesehatan_nominal: parseFloat(item.bpjs_kesehatan || 0)` dan `bpjs_ketenagakerjaan_nominal: parseFloat(item.bpjs_ketenagakerjaan || 0)`.

---

## 4. Frontend UI

### 4.1 `src/components/penggajian/PenggajianSettingsModal.jsx`
- Hapus input form `BPJS Kesehatan` dan `BPJS Ketenagakerjaan`.
- Hapus `bpjs_kesehatan_nominal` dan `bpjs_ketenagakerjaan_nominal` dari state `formData` dan payload simpan.

### 4.2 `src/components/penggajian/MappingJenisModal.jsx`
- **Tabel Daftar Pegawai:**
  - Tambah kolom `BPJS Kes` dan `BPJS TK`.
  - Tampilkan input nominal per baris dengan format angka rupiah. Simpan nilai via `onBlur` ke API `action: "set_bpjs"`.
- **Bulk Action Toolbar:**
  - Saat ada pegawai yang dipilih (checkbox), sediakan input nominal `BPJS Kes` dan `BPJS TK` serta tombol `"Terapkan BPJS"` untuk menyimpan nilai ke seluruh pegawai terpilih via `action: "set_bpjs_bulk"`.

---

## 5. Report Logic (`PrintGajiReport.js`)

- Hapus pembacaan `settings.bpjs_kesehatan_nominal` dan `settings.bpjs_ketenagakerjaan_nominal`.
- Ambil nominal langsung dari masing-masing pegawai:
  ```javascript
  const isGaji = item.jenis && item.jenis.toString().trim().toUpperCase() === "GAJI";
  const bpjsKesehatan = isGaji ? parseFloat(item.bpjs_kesehatan || 0) : 0;
  const bpjsTK = isGaji ? parseFloat(item.bpjs_ketenagakerjaan || 0) : 0;
  const jumlahDiterima = parseFloat(item.gaji) - bpjsKesehatan - bpjsTK;
  ```
- Perhitungan total per halaman, `JUMLAH DIPINDAHKAN`, dan grand total grup otomatis mengakumulasikan nilai riil per pegawai.

---

## 6. Verification Plan

1. **Database Schema:** Cek kolom `bpjs_kesehatan` dan `bpjs_ketenagakerjaan` pada tabel `gaji_pegawai_mapping`.
2. **Modal Pengaturan:** Buka tombol **Pengaturan** di `/dashboard/penggajian/data-gaji`, pastikan input nominal BPJS sudah hilang dan simpan data pejabat tetap berfungsi normal.
3. **Modal Mapping:** Buka tombol **Mapping Jenis**, isi nominal BPJS untuk Pegawai A (misal: Rp 13.380 & Rp 20.000) dan Pegawai B (Rp 35.500 & Rp 22.540). Coba juga fitur bulk apply.
4. **Cetak Laporan PDF:** Cetak rekapitulasi gaji, pastikan kolom `BPJS KESEHATAN`, `BPJS TENAGA KERJA`, dan `JUMLAH DITERIMA` menampilkan nominal yang berbeda antar pegawai dan total per halaman akurat.
5. **Slip & Tanda Tangan:** Verifikasi halaman slip gaji dan tanda tangan gaji membaca nominal potongan BPJS yang sama.
