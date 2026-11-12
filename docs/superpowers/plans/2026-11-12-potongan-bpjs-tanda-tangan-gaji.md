# Integrasi Potongan BPJS pada Tanda Tangan Gaji Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menampilkan rincian potongan BPJS Kesehatan dan Ketenagakerjaan dari `penggajian_settings` serta menetapkan nominal bersih (setelah potongan) sebagai nominal yang ditandatangani pegawai pada menu `/dashboard/tanda-tangan-gaji`.

**Architecture:** Backend NestJS GraphQL (`website/backend`) membaca tabel `penggajian_settings` untuk memotong gaji bruto jenis `Gaji` menjadi nominal bersih autoritatif dan mengirim field `gajiOriginal`, `bpjsKesehatan`, `bpjsKetenagakerjaan` via `GajiValidasiItemDto`. Frontend Next.js (`sdm`) membaca field ini, merender breakdown visual di kartu dan modal tanda tangan, serta memvalidasi pengesahan berbasis nominal bersih.

**Tech Stack:** NestJS, TypeScript, GraphQL (Code-first), TypeORM / MySQL, Next.js (App Router), Tailwind CSS, Lucide React.

## Global Constraints
- Potongan BPJS hanya berlaku untuk item dengan `jenis === 'Gaji'` (case-insensitive).
- Nominal potongan BPJS bersumber dari baris terbaru tabel `penggajian_settings`.
- Nominal akhir bersih tidak boleh negatif (`Math.max(0, nominal)`).
- Menjaga integritas tabel tanda tangan `gaji_validasi`.

---

### Task 1: Update DTO & Service Backend NestJS

**Files:**
- Modify: `website/backend/src/sdm/dto/gaji-validasi-types.ts`
- Modify: `website/backend/src/sdm/gaji-validasi.service.ts`

**Interfaces:**
- Produces: `GajiValidasiItemDto` with optional fields: `gajiOriginal?: number`, `bpjsKesehatan?: number`, `bpjsKetenagakerjaan?: number`.

- [ ] **Step 1: Tambah field DTO pada `GajiValidasiItemDto`**
  Edit `website/backend/src/sdm/dto/gaji-validasi-types.ts` tambahkan:
  ```typescript
  @Field(() => Float, { nullable: true })
  gajiOriginal?: number;

  @Field(() => Float, { nullable: true })
  bpjsKesehatan?: number;

  @Field(() => Float, { nullable: true })
  bpjsKetenagakerjaan?: number;
  ```

- [ ] **Step 2: Update pemetaan di `gaji-validasi.service.ts`**
  Edit `website/backend/src/sdm/gaji-validasi.service.ts` untuk memetakan row repository:
  ```typescript
  gajiOriginal: row.gaji_original != null ? Number(row.gaji_original) : undefined,
  bpjsKesehatan: row.bpjs_kesehatan != null ? Number(row.bpjs_kesehatan) : undefined,
  bpjsKetenagakerjaan: row.bpjs_ketenagakerjaan != null ? Number(row.bpjs_ketenagakerjaan) : undefined,
  ```

- [ ] **Step 3: Verifikasi kompilasi DTO & Service**
  Jalankan `npx tsc --noEmit` di `website/backend`.

---

### Task 2: Implementasi Perhitungan Potongan BPJS di Repository Backend

**Files:**
- Modify: `website/backend/src/sdm/repositories/gaji-validasi.repository.ts`

**Interfaces:**
- Consumes: Table `penggajian_settings` (`bpjs_kesehatan_nominal`, `bpjs_ketenagakerjaan_nominal`), table `gaji_pegawai`.
- Produces: Array of rows containing `gaji_original`, `bpjs_kesehatan`, `bpjs_ketenagakerjaan`, dan `nominal` (bersih).

- [ ] **Step 1: Ambil setting BPJS di `findMyGajiValidasi`**
  Query setting penggajian aktif:
  ```typescript
  const settingsRows = await this.manager.query(
    `SELECT bpjs_kesehatan_nominal, bpjs_ketenagakerjaan_nominal FROM penggajian_settings ORDER BY id DESC LIMIT 1`,
  );
  const settings = Array.isArray(settingsRows) && settingsRows.length > 0 ? settingsRows[0] : null;
  const nominalBPJSKes = settings ? parseFloat(settings.bpjs_kesehatan_nominal) || 0 : 0;
  const nominalBPJSTK = settings ? parseFloat(settings.bpjs_ketenagakerjaan_nominal) || 0 : 0;
  ```

- [ ] **Step 2: Hitung potongan BPJS per row**
  Untuk setiap row hasil query `gp.gaji`:
  ```typescript
  return rows.map((row) => {
    const isGaji = row.jenis && String(row.jenis).trim().toUpperCase() === 'GAJI';
    const grossGaji = Number(row.nominal || 0);
    if (isGaji) {
      const netNominal = Math.max(0, grossGaji - (nominalBPJSKes + nominalBPJSTK));
      return {
        ...row,
        gaji_original: grossGaji,
        bpjs_kesehatan: nominalBPJSKes,
        bpjs_ketenagakerjaan: nominalBPJSTK,
        nominal: netNominal,
      };
    }
    return {
      ...row,
      gaji_original: grossGaji,
      bpjs_kesehatan: 0,
      bpjs_ketenagakerjaan: 0,
      nominal: grossGaji,
    };
  });
  ```

- [ ] **Step 3: Build backend NestJS**
  Jalankan `npm run build` di `website/backend` dan pastikan tidak ada error.

---

### Task 3: Update GraphQL Client Query di Frontend Next.js

**Files:**
- Modify: `sdm/src/lib/gaji-validasi-gql-client.js`

**Interfaces:**
- Consumes: GraphQL Query `myGajiValidasiList`.
- Produces: Data item slip gaji dengan `gajiOriginal`, `bpjsKesehatan`, `bpjsKetenagakerjaan`.

- [ ] **Step 1: Tambahkan field pada query `fetchMyGajiValidasiList`**
  Edit `sdm/src/lib/gaji-validasi-gql-client.js`:
  ```graphql
  gajiOriginal
  bpjsKesehatan
  bpjsKetenagakerjaan
  ```

- [ ] **Step 2: Verifikasi respons query**
  Pastikan parser GraphQL di client menerima field tanpa syntax error.

---

### Task 4: Update UI Kartu Gaji Pokok & Modal Tanda Tangan

**Files:**
- Modify: `sdm/src/app/dashboard/tanda-tangan-gaji/page.js`
- Modify: `sdm/src/components/penggajian/TandaTanganModal.jsx`

**Interfaces:**
- Consumes: `item.gajiOriginal`, `item.bpjsKesehatan`, `item.bpjsKetenagakerjaan`, `item.nominal`.
- Produces: Breakdown visual potongan BPJS di kartu dan modal tanda tangan.

- [ ] **Step 1: Tampilkan rincian potongan di kartu Gaji Pokok (`page.js`)**
  Pada `GajiSectionContent` di `sdm/src/app/dashboard/tanda-tangan-gaji/page.js`:
  Jika `type === "Gaji Pokok"` dan ada potongan BPJS (`item.bpjsKesehatan > 0 || item.bpjsKetenagakerjaan > 0`):
  Tampilkan baris:
  - Gaji Pokok Kotor (`formatRupiah(item.gajiOriginal || item.nominal)`)
  - Potongan BPJS Kesehatan (`- formatRupiah(item.bpjsKesehatan)`) dengan styling badge merah/teks `text-rose-600`
  - Potongan BPJS Ketenagakerjaan (`- formatRupiah(item.bpjsKetenagakerjaan)`) dengan styling badge merah/teks `text-rose-600`
  - Total Gaji Diterima (Bersih) sebagai angka utama.

- [ ] **Step 2: Update passing data ke `TandaTanganModal` di `page.js`**
  Pastikan `gajiOriginal`, `bpjsKesehatan`, dan `bpjsKetenagakerjaan` diteruskan dalam objek `gajiData` ke `TandaTanganModal`.

- [ ] **Step 3: Tampilkan rincian potongan di `TandaTanganModal.jsx`**
  Pada `TandaTanganModal.jsx`:
  Dalam box rincian dokumen sebelum tanda tangan, jika ada potongan BPJS:
  Tampilkan sub-list potongan BPJS Kesehatan dan BPJS Ketenagakerjaan dengan tanda minus agar transparan bagi pegawai.

---

### Task 5: Verifikasi Akhir & Lint

**Files:**
- All touched files in `website/backend` and `sdm`.

- [ ] **Step 1: Jalankan typecheck & build backend**
  ```bash
  cd website/backend && npm run build
  ```
- [ ] **Step 2: Jalankan lint & build test frontend**
  ```bash
  cd sdm && npm run lint || npx eslint src/app/dashboard/tanda-tangan-gaji/page.js src/components/penggajian/TandaTanganModal.jsx src/lib/gaji-validasi-gql-client.js
  ```
- [ ] **Step 3: Commit perubahan**
  Commit perubahan terpisah untuk backend dan frontend.
