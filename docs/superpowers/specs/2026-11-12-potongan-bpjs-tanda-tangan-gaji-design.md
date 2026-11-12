# Desain Teknis: Integrasi Potongan BPJS Kesehatan & Ketenagakerjaan pada Tanda Tangan Gaji

- **Tanggal**: 2026-11-12
- **Status**: Draft (Menunggu Konfirmasi User)
- **Modul**: `website/backend` (NestJS GraphQL) & `sdm` (Next.js App)

---

## 1. Latar Belakang & Masalah
Pada menu `/dashboard/penggajian/data-gaji` (Next.js) dan slip gaji pegawai, nominal gaji pokok telah dikurangi potongan BPJS Kesehatan dan BPJS Ketenagakerjaan yang dikonfigurasi melalui tabel `penggajian_settings`.

Namun, pada menu `/dashboard/tanda-tangan-gaji` (validasi dan tanda tangan elektronik oleh pegawai), data diambil melalui GraphQL query `myGajiValidasiList` yang langsung membaca nilai `gp.gaji` (gaji kotor) tanpa potongan BPJS. Akibatnya:
1. Nominal gaji pokok yang divalidasi dan ditandatangani pegawai tidak cocok dengan nominal gaji bersih yang diterima pegawai.
2. Tidak ada transparansi rincian potongan BPJS Kesehatan dan Ketenagakerjaan pada kartu dan modal tanda tangan digital.

---

## 2. Sasaran & Kriteria Sukses
1. **Autoritatif di Backend**: GraphQL backend `website/backend` membaca pengaturan BPJS dari tabel `penggajian_settings` dan menghitung nominal bersih untuk jenis `Gaji`.
2. **Kesesuaian Data**:
   - `gajiOriginal`: Nominal bruto sebelum potongan.
   - `bpjsKesehatan`: Nominal potongan BPJS Kesehatan dari `penggajian_settings`.
   - `bpjsKetenagakerjaan`: Nominal potongan BPJS Ketenagakerjaan dari `penggajian_settings`.
   - `nominal`: Gaji bersih (`Math.max(0, gajiOriginal - (bpjsKesehatan + bpjsKetenagakerjaan))`) yang menjadi objek pengesahan tanda tangan.
   - Untuk jenis bukan `Gaji` (misal `Jasa`), potongan BPJS = 0 dan nominal tidak dipotong.
3. **UI Transparan**:
   - Kartu Gaji Pokok pada `/dashboard/tanda-tangan-gaji` menampilkan rincian: Gaji Kotor, - Potongan BPJS Kesehatan, - Potongan BPJS Ketenagakerjaan, dan Total Gaji Bersih.
   - Modal tanda tangan `TandaTanganModal` menampilkan ringkasan potongan sebelum konfirmasi tanda tangan.

---

## 3. Detail Perubahan Arsitektur

### A. Backend (`website/backend`)
1. **DTO Definition** (`src/sdm/dto/gaji-validasi-types.ts`):
   Tambahkan field pada `GajiValidasiItemDto`:
   ```typescript
   @Field(() => Float, { nullable: true })
   gajiOriginal?: number;

   @Field(() => Float, { nullable: true })
   bpjsKesehatan?: number;

   @Field(() => Float, { nullable: true })
   bpjsKetenagakerjaan?: number;
   ```

2. **Repository** (`src/sdm/repositories/gaji-validasi.repository.ts`):
   - Query `penggajian_settings`:
     ```sql
     SELECT bpjs_kesehatan_nominal, bpjs_ketenagakerjaan_nominal 
     FROM penggajian_settings 
     ORDER BY id DESC LIMIT 1
     ```
   - Dalam pemetaan baris `gaji_pegawai`:
     - Jika `row.jenis` bernilai `GAJI` (case-insensitive):
       - `gajiOriginal = Number(row.nominal || 0)`
       - `bpjsKesehatan = Number(settings.bpjs_kesehatan_nominal || 0)`
       - `bpjsKetenagakerjaan = Number(settings.bpjs_ketenagakerjaan_nominal || 0)`
       - `nominal = Math.max(0, gajiOriginal - (bpjsKesehatan + bpjsKetenagakerjaan))`
     - Jika selain `GAJI`:
       - `gajiOriginal = Number(row.nominal || 0)`
       - `bpjsKesehatan = 0`
       - `bpjsKetenagakerjaan = 0`
       - `nominal = Number(row.nominal || 0)`

3. **Service** (`src/sdm/gaji-validasi.service.ts`):
   Meneruskan field `gajiOriginal`, `bpjsKesehatan`, `bpjsKetenagakerjaan` dari repository ke DTO.

### B. Frontend (`sdm`)
1. **GraphQL Client Query** (`src/lib/gaji-validasi-gql-client.js`):
   Tambahkan `gajiOriginal`, `bpjsKesehatan`, `bpjsKetenagakerjaan` pada query `GetMyGajiValidasiList`.

2. **Halaman Tanda Tangan** (`src/app/dashboard/tanda-tangan-gaji/page.js`):
   - Pada komponen `GajiSectionContent`:
     Jika `item.bpjsKesehatan > 0 || item.bpjsKetenagakerjaan > 0`:
     - Tampilkan sub-rincian:
       - Gaji Kotor: `formatRupiah(item.gajiOriginal || item.nominal)`
       - BPJS Kesehatan: `- formatRupiah(item.bpjsKesehatan)` (warna rose/merah)
       - BPJS Ketenagakerjaan: `- formatRupiah(item.bpjsKetenagakerjaan)` (warna rose/merah)
     - Nominal utama yang disahkan: `formatRupiah(nominalValue)` (gaji bersih).
   - Teruskan field `gajiOriginal`, `bpjsKesehatan`, `bpjsKetenagakerjaan` ke `TandaTanganModal`.

3. **Modal Pengesahan** (`src/components/penggajian/TandaTanganModal.jsx`):
   - Jika ada potongan BPJS, tampilkan baris pengurangan pada ringkasan dokumen agar pegawai mengetahui rincian sebelum membubuhkan tanda tangan canvas.

---

## 4. Penanganan Edge Cases & Keamanan
1. **Tabel Pengaturan Kosong**: Jika `penggajian_settings` belum diisi admin, potongan default adalah 0, sehingga tidak memicu error query.
2. **Nominal Minus**: Digunakan proteksi `Math.max(0, ...)` agar gaji bersih tidak bernilai negatif.
3. **Integritas Tanda Tangan**: Tanda tangan dicatat pada `gaji_validasi` dengan mengacu pada `gaji_id`. Nominal bersih dihitung secara konsisten oleh backend saat slip dibuka.

---

## 5. Rencana Verifikasi
1. **Backend Verification**:
   - `npm run build` di `website/backend` untuk validasi TypeScript & GraphQL compiler.
   - Query GraphQL `myGajiValidasiList` mengembalikan `gajiOriginal`, `bpjsKesehatan`, `bpjsKetenagakerjaan`, dan `nominal` bersih.
2. **Frontend Verification**:
   - Jalankan pemeriksaan lint/syntax pada file Next.js yang diubah.
   - Uji visual: kartu Gaji Pokok menampilkan rincian potongan dan total bersih.
   - Uji modal: popup tanda tangan menampilkan nominal bersih dan rincian BPJS.
