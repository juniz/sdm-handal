# Design Spec: Penghapusan Kolom Pangkat dan NIP/NRP pada Cetak Rekapitulasi Gaji

**Tanggal:** 2026-11-13  
**Status:** Approved by User  
**Target File:** `src/components/penggajian/PrintGajiReport.js`

---

## 1. Konteks & Tujuan
Pada halaman `/dashboard/penggajian/data-gaji`, fitur cetak rekapitulasi gaji non-PNS/POL saat ini menampilkan kolom `PANGKAT` dan `NIP` yang selalu bernilai `-`. Pengguna meminta untuk menghilangkan kolom NRP/NIP dan Pangkat agar tabel cetak lebih ringkas dan proporsional.

---

## 2. Rincian Perubahan

### A. Definisi Kolom (`columns` & `head`)
Hapus definisi kolom `pangkat` dan `nip` pada kedua mode cetak (`groupByContract = false` dan `groupByContract = true`):
- `columns`: Buang `{ header: "PANGKAT", dataKey: "pangkat" }` dan `{ header: "NIP", dataKey: "nip" }`.
- `head`: Buang sel header `PANGKAT` dan `NIP`.

### B. Mapper Data (`rows`)
Pada pembuatan array baris data `rows`:
- Hapus properti `pangkat: "-"` dan `nip: "-"`.

### C. Penyesuaian Lebar Kolom (`columnStyles`)
Total lebar tabel 277 mm (A4 Landscape) dipertahankan dengan mendistribusikan ruang kosong ke kolom `nama` dan `jabatan`:

1. **Format Standar (`groupByContract = false`):**
   - Ruang kosong: 28 mm (Pangkat 14 mm + NIP 14 mm).
   - `nama`: diperlebar dari 43 mm menjadi **61 mm** (+18 mm).
   - `jabatan`: diperlebar dari 28 mm menjadi **38 mm** (+10 mm).
   - Kolom lainnya tetap: `no` (12), `jumlah` (28), `bpjs_kes` (26), `bpjs_tk` (26), `total` (28), `ttd1` (29), `ttd2` (29). Total: 277 mm.

2. **Format Kelompok Kontrak (`groupByContract = true`):**
   - Ruang kosong: 27 mm (Pangkat 16 mm + NIP 11 mm).
   - `nama`: diperlebar dari 37 mm menjadi **54 mm** (+17 mm).
   - `jabatan`: diperlebar dari 26 mm menjadi **36 mm** (+10 mm).
   - Kolom lainnya tetap: `no` (10), `tgl_kontrak` (22), `jumlah` (26), `bpjs_kes` (24), `bpjs_tk` (24), `total` (26), `ttd1` (27.5), `ttd2` (27.5). Total: 277 mm.

### D. Penyesuaian Indeks Footer & Totals
Karena 2 kolom sebelum kolom `JABATAN` dan `JUMLAH` dihilangkan, posisi indeks kolom bergeser 2 angka ke kiri:
- `jumlahColIdx = groupByContract ? 4 : 3;` (sebelumnya `6 : 5`)
- `bpjsKesColIdx = groupByContract ? 5 : 4;` (sebelumnya `7 : 6`)
- `bpjsTkColIdx = groupByContract ? 6 : 5;` (sebelumnya `8 : 7`)
- `totalColIdx = groupByContract ? 7 : 6;` (sebelumnya `9 : 8`)
- `normalHeaderColCount = groupByContract ? 8 : 7;` (sebelumnya `10 : 9`)
- `colSpan` pada baris foot "JUMLAH DIPINDAHKAN": `groupByContract ? 4 : 3;` (sebelumnya `6 : 5`)

---

## 3. Rencana Verifikasi
1. Lint/build check pada file `src/components/penggajian/PrintGajiReport.js`.
2. Validasi visual cetak pada browser (kedua format: Standar dan Kelompok Kontrak) memastikan tidak ada error pergeseran total/footer dan tabel pas di margin landscape A4.
