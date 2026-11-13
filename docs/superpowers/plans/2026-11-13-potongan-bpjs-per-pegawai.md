# Potongan BPJS Individual per Pegawai Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menghapus pengaturan nominal global BPJS pada menu data gaji dan menggantinya dengan nominal potongan BPJS fleksibel per individu pegawai melalui modal Mapping Jenis Pegawai (`gaji_pegawai_mapping`).

**Architecture:** Memperluas tabel `gaji_pegawai_mapping` dengan kolom `bpjs_kesehatan` dan `bpjs_ketenagakerjaan`. Mengintegrasikan input nominal BPJS per baris dan massal pada `MappingJenisModal.jsx`, membersihkan form BPJS di `PenggajianSettingsModal.jsx`, serta memperbarui seluruh kalkulasi laporan cetak PDF, slip gaji, dan tanda tangan gaji agar membaca data perorangan.

**Tech Stack:** Next.js (App Router), React, MySQL (rawQuery via db-helper), jsPDF, jspdf-autotable, Tailwind CSS.

## Global Constraints

- Kolom baru pada `gaji_pegawai_mapping`: `bpjs_kesehatan DECIMAL(15,2) NOT NULL DEFAULT 0.00` dan `bpjs_ketenagakerjaan DECIMAL(15,2) NOT NULL DEFAULT 0.00`.
- Nilai default potongan adalah 0 jika belum diset.
- Semua query penggajian yang membaca BPJS harus `LEFT JOIN gaji_pegawai_mapping gpm ON gp.nik = gpm.nik`.
- Hapus input BPJS dari `PenggajianSettingsModal.jsx` tanpa merusak form simpan pejabat (Karumkit & Bendahara).

---

### Task 1: Skema Database & API Mapping BPJS

**Files:**
- Modify: `src/app/api/gaji-pegawai/mapping/route.js:17-35,84-110,180-220`
- Test: `scripts/test-bpjs-mapping-api.mjs`

**Interfaces:**
- Consumes: `action: "set_bpjs"` (`{ nik, bpjs_kesehatan, bpjs_ketenagakerjaan }`), `action: "set_bpjs_bulk"` (`{ nik_list, bpjs_kesehatan, bpjs_ketenagakerjaan }`).
- Produces: Response GET memuat `bpjs_kesehatan` dan `bpjs_ketenagakerjaan` per pegawai.

- [ ] **Step 1: Tulis skrip verifikasi penambahan kolom database**

Buat file `scripts/test-bpjs-mapping-api.mjs`:

```javascript
import { rawQuery } from "../src/lib/db-helper.js";

async function testMigration() {
    console.log("Checking columns in gaji_pegawai_mapping...");
    const cols = await rawQuery(`
        SELECT COLUMN_NAME, DATA_TYPE 
        FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE TABLE_SCHEMA = DATABASE() 
          AND TABLE_NAME = 'gaji_pegawai_mapping'
          AND COLUMN_NAME IN ('bpjs_kesehatan', 'bpjs_ketenagakerjaan')
    `);
    console.log("Found columns:", cols.map(c => c.COLUMN_NAME));
    process.exit(0);
}

testMigration().catch(err => {
    console.error("Migration check failed:", err);
    process.exit(1);
});
```

- [ ] **Step 2: Jalankan skrip awal (verifikasi baseline)**

Jalankan: `node scripts/test-bpjs-mapping-api.mjs`  
Expected: Output array kosong sebelum migrasi.

- [ ] **Step 3: Update `src/app/api/gaji-pegawai/mapping/route.js`**

1. Pada `ensureTables()` tambahkan query alter:
```javascript
await rawQuery(`
    ALTER TABLE gaji_pegawai_mapping 
    ADD COLUMN IF NOT EXISTS bpjs_kesehatan DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS bpjs_ketenagakerjaan DECIMAL(15,2) NOT NULL DEFAULT 0.00
`);
```
2. Pada query `GET pegawaiList`, tambahkan:
```sql
COALESCE(gpm.bpjs_kesehatan, 0) as bpjs_kesehatan,
COALESCE(gpm.bpjs_ketenagakerjaan, 0) as bpjs_ketenagakerjaan
```
3. Pada `POST`, tambahkan handler:
- `action === "set_bpjs"`:
```javascript
if (action === "set_bpjs") {
    const { nik, bpjs_kesehatan, bpjs_ketenagakerjaan } = body;
    if (!nik) return NextResponse.json({ message: "NIK wajib diisi" }, { status: 400 });
    await rawQuery(`
        INSERT INTO gaji_pegawai_mapping (nik, kategori_id, bpjs_kesehatan, bpjs_ketenagakerjaan)
        VALUES (?, NULL, ?, ?)
        ON DUPLICATE KEY UPDATE 
            bpjs_kesehatan = VALUES(bpjs_kesehatan),
            bpjs_ketenagakerjaan = VALUES(bpjs_ketenagakerjaan)
    `, [nik, parseFloat(bpjs_kesehatan || 0), parseFloat(bpjs_ketenagakerjaan || 0)]);
    return NextResponse.json({ status: "success", message: "Nominal BPJS berhasil disimpan" });
}
```
- `action === "set_bpjs_bulk"`:
```javascript
if (action === "set_bpjs_bulk") {
    const { nik_list, bpjs_kesehatan, bpjs_ketenagakerjaan } = body;
    if (!Array.isArray(nik_list) || nik_list.length === 0) {
        return NextResponse.json({ message: "nik_list tidak boleh kosong" }, { status: 400 });
    }
    const valKes = parseFloat(bpjs_kesehatan || 0);
    const valTk = parseFloat(bpjs_ketenagakerjaan || 0);
    const values = nik_list.map(nik => `(${rawQuery.escape ? rawQuery.escape(nik) : `'${nik}'`}, NULL, ${valKes}, ${valTk})`).join(",");
    // atau gunakan loop / batch insert query standar
    for (const nik of nik_list) {
        await rawQuery(`
            INSERT INTO gaji_pegawai_mapping (nik, kategori_id, bpjs_kesehatan, bpjs_ketenagakerjaan)
            VALUES (?, NULL, ?, ?)
            ON DUPLICATE KEY UPDATE 
                bpjs_kesehatan = VALUES(bpjs_kesehatan),
                bpjs_ketenagakerjaan = VALUES(bpjs_ketenagakerjaan)
        `, [nik, valKes, valTk]);
    }
    return NextResponse.json({ status: "success", message: "Nominal BPJS massal berhasil disimpan" });
}
```

- [ ] **Step 4: Jalankan verifikasi skrip test**

Jalankan: `node scripts/test-bpjs-mapping-api.mjs`  
Expected: Kolom `bpjs_kesehatan` dan `bpjs_ketenagakerjaan` terdeteksi.

- [ ] **Step 5: Commit perubahan backend mapping**

```bash
git add src/app/api/gaji-pegawai/mapping/route.js scripts/test-bpjs-mapping-api.mjs
git commit -m "feat(penggajian): add individual bpjs support to mapping api and table"
```

---

### Task 2: Pembersihan Setting Global BPJS

**Files:**
- Modify: `src/app/api/penggajian-settings/route.js`
- Modify: `src/components/penggajian/PenggajianSettingsModal.jsx`

**Interfaces:**
- Consumes: Modal pengaturan hanya mengirim data pejabat.
- Produces: API setting hanya memproses `karumkit_*` dan `bendahara_*`.

- [ ] **Step 1: Hapus BPJS dari `src/app/api/penggajian-settings/route.js`**

Hapus kolom `bpjs_kesehatan_nominal` dan `bpjs_ketenagakerjaan_nominal` dari query UPDATE dan INSERT pada `POST /api/penggajian-settings`. Kembalikan data pejabat saja di GET.

- [ ] **Step 2: Hapus input form BPJS dari `src/components/penggajian/PenggajianSettingsModal.jsx`**

1. Hapus state `bpjs_kesehatan_nominal` dan `bpjs_ketenagakerjaan_nominal` dari default state.
2. Hapus blok Card / Section input `Pengaturan Potongan BPJS (Format Kontrak)` (input BPJS Kesehatan & BPJS Ketenagakerjaan).
3. Pastikan layout modal tetap rapi dan tombol Simpan hanya menyimpan data Karumkit & Bendahara.

- [ ] **Step 3: Verifikasi sintaks JSX**

Jalankan node check sintaks untuk memastikan tidak ada tag penutup yang tertinggal atau error variabel.

- [ ] **Step 4: Commit pembersihan setting global**

```bash
git add src/app/api/penggajian-settings/route.js src/components/penggajian/PenggajianSettingsModal.jsx
git commit -m "refactor(penggajian): remove global bpjs deduction inputs from settings modal"
```

---

### Task 3: Input BPJS per Pegawai di `MappingJenisModal.jsx`

**Files:**
- Modify: `src/components/penggajian/MappingJenisModal.jsx`

**Interfaces:**
- Consumes: Input nominal angka Rupiah dari user pada baris tabel & toolbar bulk.
- Produces: Request POST `set_bpjs` dan `set_bpjs_bulk` ke `/api/gaji-pegawai/mapping`.

- [ ] **Step 1: Tambah state & input BPJS di toolbar bulk action**

Di samping dropdown kategori pada toolbar seleksi massal (`selectedNiks.length > 0`):
1. Tambah input numeric `bulkBpjsKes` dan `bulkBpjsTk`.
2. Tambah tombol `"Set BPJS"` yang memanggil `/api/gaji-pegawai/mapping` dengan payload `action: "set_bpjs_bulk"`.

- [ ] **Step 2: Tambah kolom BPJS di tabel daftar pegawai**

1. Tambah header tabel: `BPJS Kes` dan `BPJS TK`.
2. Pada tiap baris pegawai, render input angka sederhana (dengan state lokal per baris / auto update `onBlur` ke API `action: "set_bpjs"`).
3. Beri indikator visual loading/sukses ringkas saat nilai disimpan.

- [ ] **Step 3: Verifikasi sintaks JSX & flow update data**

Pastikan data reload/update state lokal saat nominal disimpan sehingga tidak perlu full reload halaman.

- [ ] **Step 4: Commit perubahan modal mapping**

```bash
git add src/components/penggajian/MappingJenisModal.jsx
git commit -m "feat(penggajian): add per-employee bpjs inputs and bulk update to mapping modal"
```

---

### Task 4: Integrasi Konsumen (PDF Print Report, Slip, Tanda Tangan)

**Files:**
- Modify: `src/app/api/gaji-pegawai/print/route.js`
- Modify: `src/components/penggajian/PrintGajiReport.js`
- Modify: `src/app/api/gaji/route.js`

**Interfaces:**
- Consumes: Nilai `item.bpjs_kesehatan` dan `item.bpjs_ketenagakerjaan` dari `gaji_pegawai_mapping`.
- Produces: Nilai potongan perorangan di tabel PDF, slip gaji, dan kartu tanda tangan gaji.

- [ ] **Step 1: Update `src/app/api/gaji-pegawai/print/route.js`**

Tambahkan kolom pada `dataQuery`:
```sql
COALESCE(gpm.bpjs_kesehatan, 0) as bpjs_kesehatan,
COALESCE(gpm.bpjs_ketenagakerjaan, 0) as bpjs_ketenagakerjaan
```

- [ ] **Step 2: Update `src/components/penggajian/PrintGajiReport.js`**

Ganti baris kalkulasi potongan baris pegawai:
```javascript
const isGaji = item.jenis && item.jenis.toString().trim().toUpperCase() === "GAJI";
const bpjsKesehatan = isGaji ? parseFloat(item.bpjs_kesehatan || 0) : 0;
const bpjsTK = isGaji ? parseFloat(item.bpjs_ketenagakerjaan || 0) : 0;
const jumlahDiterima = parseFloat(item.gaji) - bpjsKesehatan - bpjsTK;
```
Hapus ketergantungan pada `settings.bpjs_kesehatan_nominal` dan `settings.bpjs_ketenagakerjaan_nominal`.

- [ ] **Step 3: Update `src/app/api/gaji/route.js`**

1. Tambahkan `LEFT JOIN gaji_pegawai_mapping gpm ON gp.nik = gpm.nik`.
2. Kirim:
```javascript
bpjs_kesehatan_nominal: parseFloat(item.bpjs_kesehatan || 0),
bpjs_ketenagakerjaan_nominal: parseFloat(item.bpjs_ketenagakerjaan || 0)
```
agar slip gaji dan kartu tanda tangan gaji otomatis membaca nominal akurat per individu.

- [ ] **Step 4: Commit integrasi konsumen gaji**

```bash
git add src/app/api/gaji-pegawai/print/route.js src/components/penggajian/PrintGajiReport.js src/app/api/gaji/route.js
git commit -m "feat(penggajian): use per-employee bpjs deductions in report, slip, and signature"
```

---

### Task 5: Verifikasi Menyeluruh & Cleanup

**Files:**
- Clean: `scripts/test-bpjs-mapping-api.mjs`
- Verify: Seluruh route dan komponen penggajian

- [ ] **Step 1: Hapus skrip test temporary**

```bash
rm -f scripts/test-bpjs-mapping-api.mjs
```

- [ ] **Step 2: Jalankan syntax & lint check**

Jalankan check pada file-file yang dimodifikasi.

- [ ] **Step 3: Verifikasi fungsional**

1. Buka modal Pengaturan: form input BPJS sudah bersih.
2. Buka modal Mapping: input nominal BPJS beda untuk 2 pegawai.
3. Cetak laporan PDF: nominal BPJS di kolom tabel tampil beda sesuai input dan akumulasi total baris benar.
4. Buka slip gaji pegawai terkait: rincian potongan BPJS cocok.

- [ ] **Step 4: Final commit**

```bash
git status
```
