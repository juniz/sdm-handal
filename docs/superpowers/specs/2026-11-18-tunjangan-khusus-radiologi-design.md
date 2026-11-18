# Tunjangan Khusus Unit Radiologi — Design Spec

**Date:** 2026-11-18  
**Route:** `/dashboard/penggajian/gapok`  
**Files Affected:**
- `database/create_gaji_tunjangan_radiologi_table.sql` (new)
- `src/app/api/gaji-pegawai/tunjangan-radiologi/route.js` (new)
- `src/components/penggajian/PrintGajiReport.js` (modify)
- `src/app/dashboard/penggajian/gapok/page.js` (modify)

---

## 1. Goal

Menyediakan pengelolaan **Tunjangan Khusus Pegawai Unit Radiologi (`departemen = 'RAD'`)** pada halaman `/dashboard/penggajian/gapok` dalam tab terpisah di luar baris gaji pokok, menggunakan tabel database baru `gaji_tunjangan_radiologi`, serta fitur cetak PDF rekap tunjangan khusus lengkap dengan blok tanda tangan pejabat.

---

## 2. Database Schema (`gaji_tunjangan_radiologi`)

Dibuat di database `sik` (kolasi disamakan dengan `pegawai.nik` yaitu `latin1_swedish_ci`) melalui file dokumentasi SQL dan helper `ensureTable()` di API route:

```sql
CREATE TABLE IF NOT EXISTS gaji_tunjangan_radiologi (
    nik VARCHAR(20) CHARACTER SET latin1 COLLATE latin1_swedish_ci PRIMARY KEY,
    tunjangan DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

---

## 3. Backend API (`src/app/api/gaji-pegawai/tunjangan-radiologi/route.js`)

- **`GET /api/gaji-pegawai/tunjangan-radiologi`**:
  - Menjalankan `ensureTable()`.
  - Mengambil seluruh pegawai aktif unit Radiologi (`p.departemen = 'RAD' AND p.stts_aktif = 'AKTIF' AND p.stts_kerja NOT IN ('POL', 'PNS')`) di-`LEFT JOIN` dengan `gaji_tunjangan_radiologi` (`COALESCE(gtr.tunjangan, 0) as tunjangan`).
  - Mengambil konfigurasi penandatangan terbaru dari `penggajian_settings` (`ORDER BY id DESC LIMIT 1`).
  - Mengembalikan `{ status: "success", data, settings }`.
- **`POST /api/gaji-pegawai/tunjangan-radiologi`**:
  - Menerima `{ nik, tunjangan }`.
  - Validasi `nik` wajib ada dan `tunjangan >= 0`.
  - Menjalankan `ensureTable()`.
  - Upsert nominal tunjangan ke `gaji_tunjangan_radiologi` (`INSERT ... ON DUPLICATE KEY UPDATE tunjangan = VALUES(tunjangan)`).

---

## 4. Print PDF Rekap Tunjangan (`src/components/penggajian/PrintGajiReport.js`)

Menambahkan export fungsi `printTunjanganRadiologiReport(bulan, tahun)`:
- Mengambil data dari `/api/gaji-pegawai/tunjangan-radiologi`.
- Format A4 Landscape (`277mm` area cetak), font `10pt`.
- Kop RS Bhayangkara Tk. III Nganjuk + Judul `TUNJANGAN KHUSUS UNIT RADIOLOGI`, `BULAN [BULAN] [TAHUN]`.
- Kolom tabel `autoTable` (`tableWidth: 277`): `NO.` (`12mm`), `NAMA` (`75mm`), `NIK` (`32mm`), `JABATAN` (`52mm`), `TUNJANGAN KHUSUS` (`46mm`), `TANDA TANGAN` (`1: 30mm`, `2: 30mm`).
- Baris footer `TOTAL` berisi penjumlahan seluruh nominal tunjangan khusus radiologi.
- Blok tanda tangan Karumkit dan Bendahara Pengeluaran dari `penggajian_settings`.

---

## 5. Frontend UI (`src/app/dashboard/penggajian/gapok/page.js`)

- Menambahkan switcher 2 tab:
  1. **Gaji Pokok Pegawai** (perilaku existing tetap utuh).
  2. **Tunjangan Khusus Radiologi**:
     - Tombol **Cetak Rekap Tunjangan** -> membuka dialog pilih Bulan & Tahun -> memanggil `printTunjanganRadiologiReport(bulan, tahun)`.
     - KPI strip 3 kartu: Total Pegawai Radiologi, Tunjangan Terisi, dan Total Anggaran Tunjangan.
     - Tabel desktop & kartu mobile menampilkan `NIK`, `Nama Pegawai`, `Departemen`, `Jabatan`, `Tunjangan Khusus`, dan tombol `Edit`.
     - Dialog Edit Tunjangan Khusus untuk ubah nominal per pegawai via `POST /api/gaji-pegawai/tunjangan-radiologi`.

---

## 6. Verification Plan

1. Verifikasi sintaks seluruh file JS/JSX dengan `node -c` dan JSX parser.
2. Verifikasi pembuatan tabel `gaji_tunjangan_radiologi`, query `GET` pegawai `RAD`, dan upsert `POST` ke DB `sik`.
3. Hapus script tes sementara setelah verifikasi lolos.
