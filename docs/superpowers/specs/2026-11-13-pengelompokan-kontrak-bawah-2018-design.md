# Pengelompokan Cetak Gaji Kontrak < 2018 Berdasarkan Kategori Jenis — Design Spec

**Date:** 2026-11-13  
**Route:** `/dashboard/penggajian/data-gaji`  
**Files Affected:**
- `src/components/penggajian/PrintGajiReport.js` (modify)
- `src/app/api/gaji-pegawai/mapping/route.js` (modify)
- `src/components/penggajian/MappingJenisModal.jsx` (modify)

---

## 1. Goal

Memperluas pemisahan halaman/tabel laporan cetak rekapitulasi gaji pegawai kontrak (`groupByContract`) pada `PrintGajiReport.js` agar pegawai dengan kontrak di bawah tahun 2018 (`< 2018`) juga dikelompokkan berdasarkan **Kategori Jenis** (menggunakan mapping yang sama dari tabel `gaji_kategori_jenis` & `gaji_pegawai_mapping`), simetris dengan kelompok kontrak tahun 2018 ke atas (`>= 2018`).

Serta mempermudah pengelolaan mapping pegawai kontrak lama di modal `MappingJenisModal.jsx` melalui penambahan opsi filter cepat (`Semua Kontrak`, `Kontrak ≥ 2018`, `Kontrak < 2018`).

---

## 2. Print Report Logic (`PrintGajiReport.js`)

Saat opsi cetak **Kelompok Kontrak** dipilih (`groupByContract === true`):

### 2.1 Klasifikasi & Partisi Grup
Pegawai dipartisi menjadi 3 kelompok besar:
1. **Kontrak < 2018 (`BELOW_2018`):**
   - Dikelompokkan per kategori jenis pegawai.
   - Punya mapping:
     - `key`: `BELOW_2018_${katId}`
     - `label`: `DI BAWAH TAHUN 2018 - ${katNama.toUpperCase()}`
     - `urutan`: `kategori_urutan` (default `9999`)
   - Belum dimapping (`kategori_jenis == null`):
     - `key`: `BELOW_2018_UNMAPPED`
     - `label`: `DI BAWAH TAHUN 2018 (BELUM DIMAPPING)`
     - `urutan`: `999999`
2. **Kontrak >= 2018 (`2018_AND_ABOVE`):**
   - Punya mapping:
     - `key`: `2018_${katId}`
     - `label`: `TAHUN 2018 KE ATAS - ${katNama.toUpperCase()}`
     - `urutan`: `kategori_urutan`
   - Belum dimapping:
     - `key`: `2018_UNMAPPED`
     - `label`: `TAHUN 2018 KE ATAS (BELUM DIMAPPING)`
     - `urutan`: `999999`
3. **Belum Ada TMT Kontrak (`NO_CONTRACT`):**
   - `key`: `NO_CONTRACT`
   - `label`: `BELUM ADA TMT KONTRAK`

### 2.2 Urutan Render PDF
Urutan halaman grup yang dirender:
1. Seluruh sub-grup `BELOW_2018` (diurutkan berdasarkan `urutan ASC, label ASC`).
2. Seluruh sub-grup `2018_AND_ABOVE` (diurutkan berdasarkan `urutan ASC, label ASC`).
3. Sub-grup `NO_CONTRACT` (jika ada).
*Hanya grup yang memiliki pegawai (`items.length > 0`) yang dirender ke PDF.*

### 2.3 Format Halaman Tiap Grup
- Header sub-label: `TMT KONTRAK: ${group.label}`
- Nomor urut baris pegawai di-reset mulai dari 1 pada tiap grup.
- Akumulasi total nominal gaji, BPJS Kesehatan, BPJS Ketenagakerjaan, dan Jumlah Diterima dihitung mandiri per grup.
- Blok tanda tangan Karumkit & Bendahara dicetak di akhir tabel tiap grup.

---

## 3. Backend API (`/api/gaji-pegawai/mapping/route.js`)

Mendukung query parameter penyaringan periode kontrak:
- Parameter baru: `filter_kontrak` dengan nilai:
  - `lt_2018`: `YEAR(p.mulai_kontrak) < 2018 AND p.mulai_kontrak IS NOT NULL`
  - `gte_2018`: `YEAR(p.mulai_kontrak) >= 2018 OR p.mulai_kontrak IS NULL`
  - `all`: Tanpa filter tahun mulai kontrak.
- Backwards compatibility: jika `filter_kontrak` tidak diisi, cek param legacy `hanya_2018`:
  - `hanya_2018 === 'false'` -> ekuivalen `all`.
  - Default jika keduanya kosong -> `gte_2018`.

---

## 4. Frontend UI (`MappingJenisModal.jsx`)

1. **Filter Kontrak Cepat:**
   - Ubah toggle tunggal `hanya2018` menjadi kontrol seleksi 3 status:
     - `Semua Kontrak` (`all`)
     - `Kontrak ≥ 2018` (`gte_2018`)
     - `Kontrak < 2018` (`lt_2018`)
   - Default awal tetap `Kontrak ≥ 2018` atau `Semua Kontrak`.
2. **Copy / Labeling:**
   - Perbarui teks deskripsi dialog agar mencerminkan pengelolaan kategori untuk seluruh pegawai kontrak (baik sebelum maupun sesudah 2018).
3. **Aksi Mapping:**
   - Dropdown baris dan aksi massal (bulk select checkbox + dropdown) berfungsi langsung untuk pegawai `< 2018`.

---

## 5. Verification Plan

1. **Mapping Pegawai:**
   - Buka `/dashboard/penggajian/data-gaji` -> klik **Mapping Jenis**.
   - Filter `Kontrak < 2018`, petakan beberapa pegawai ke kategori (misal: Administrasi, Nakes).
   - Pastikan mapping tersimpan sukses via notifikasi toast.
2. **Cetak PDF:**
   - Klik **Cetak Laporan** -> pilih **Kelompok Kontrak** -> klik **Buka Laporan**.
   - Verifikasi halaman PDF:
     - Grup pertama muncul dengan judul: `TMT KONTRAK: DI BAWAH TAHUN 2018 - [NAMA KATEGORI]`.
     - Pegawai < 2018 yang belum dipetakan masuk grup `TMT KONTRAK: DI BAWAH TAHUN 2018 (BELUM DIMAPPING)`.
     - Grup setelahnya adalah `TMT KONTRAK: TAHUN 2018 KE ATAS - ...`.
     - Nomor urut tiap grup mulai dari 1 dan total nominal matematis akurat.
