# Pengelompokan Cetak Gaji Kontrak < 2018 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menambahkan pengelompokan berdasarkan Kategori Jenis pada hasil cetak laporan gaji pegawai dengan mulai kontrak di bawah tahun 2018 (< 2018), serta menyediakan kontrol filter periode kontrak pada modal Mapping Jenis Pegawai.

**Architecture:** Memanfaatkan tabel dan skema database yang sudah ada (`gaji_kategori_jenis`, `gaji_pegawai_mapping`). Menggeneralisasi partisi pengelompokan di `PrintGajiReport.js` agar kelompok `< 2018` dan `>= 2018` sama-sama dipartisi berdasarkan kategori jenis secara simetris, memperluas parameter API mapping `/api/gaji-pegawai/mapping` dengan `filter_kontrak`, serta menyediakan selektor filter segmented 3 opsi pada `MappingJenisModal.jsx`.

**Tech Stack:** Next.js (App Router), React, jsPDF, jspdf-autotable, Tailwind CSS, MySQL (via rawQuery).

## Global Constraints

- Jangan mengubah skema database (`gaji_kategori_jenis` dan `gaji_pegawai_mapping` tetap digunakan apa adanya).
- Format label sub-header PDF: `TMT KONTRAK: DI BAWAH TAHUN 2018 - [NAMA KATEGORI]` dan `TMT KONTRAK: DI BAWAH TAHUN 2018 (BELUM DIMAPPING)`.
- Urutan halaman grup PDF: Semua kategori `< 2018` lebih dulu (terurut `urutan ASC, label ASC`), diikuti semua kategori `>= 2018`, dan diakhiri `BELUM ADA TMT KONTRAK`.
- Nomor urut baris pegawai tiap grup harus di-reset mulai dari 1.
- API `/api/gaji-pegawai/mapping` harus backward-compatible dengan query param lama `hanya_2018`.

---

### Task 1: Backend API Support untuk Filter Periode Kontrak

**Files:**
- Modify: `src/app/api/gaji-pegawai/mapping/route.js:47-83`
- Test: `scripts/test-mapping-api-filter.mjs`

**Interfaces:**
- Consumes: Query params `filter_kontrak` (`all` | `gte_2018` | `lt_2018`) atau `hanya_2018` (`true` | `false`).
- Produces: JSON response `{ status: "success", kategori: [...], pegawai: [...] }` dengan daftar pegawai terfilter sesuai periode kontrak.

- [ ] **Step 1: Tulis skrip verifikasi filter query API**

Buat file `scripts/test-mapping-api-filter.mjs` untuk menguji query SQL filter periode kontrak:

```javascript
import { rawQuery } from "../src/lib/db-helper.js";

async function testFilter() {
    console.log("Testing contract filters...");
    
    // Test lt_2018
    const lt2018 = await rawQuery(`
        SELECT COUNT(*) as cnt 
        FROM pegawai p 
        WHERE p.stts_kerja NOT IN ('POL', 'PNS') 
          AND p.stts_aktif = 'AKTIF' 
          AND YEAR(p.mulai_kontrak) < 2018 
          AND p.mulai_kontrak IS NOT NULL
    `);
    console.log("Pegawai kontrak < 2018:", lt2018[0]?.cnt);

    // Test gte_2018
    const gte2018 = await rawQuery(`
        SELECT COUNT(*) as cnt 
        FROM pegawai p 
        WHERE p.stts_kerja NOT IN ('POL', 'PNS') 
          AND p.stts_aktif = 'AKTIF' 
          AND (YEAR(p.mulai_kontrak) >= 2018 OR p.mulai_kontrak IS NULL)
    `);
    console.log("Pegawai kontrak >= 2018:", gte2018[0]?.cnt);

    process.exit(0);
}

testFilter().catch(err => {
    console.error("Filter test failed:", err);
    process.exit(1);
});
```

- [ ] **Step 2: Jalankan skrip tes untuk verifikasi data baseline**

Jalankan: `node scripts/test-mapping-api-filter.mjs`  
Expected: Output jumlah pegawai kontrak `< 2018` dan `>= 2018` tanpa error.

- [ ] **Step 3: Update `src/app/api/gaji-pegawai/mapping/route.js`**

Tambahkan penanganan parameter `filter_kontrak` pada `GET`:

```javascript
const filter_kontrak = searchParams.get("filter_kontrak"); // 'all' | 'gte_2018' | 'lt_2018'
const hanya_2018 = searchParams.get("hanya_2018");

if (filter_kontrak === "lt_2018") {
    whereClause += " AND (YEAR(p.mulai_kontrak) < 2018 AND p.mulai_kontrak IS NOT NULL)";
} else if (filter_kontrak === "all") {
    // Tidak ada batasan tanggal mulai kontrak
} else if (filter_kontrak === "gte_2018") {
    whereClause += " AND (YEAR(p.mulai_kontrak) >= 2018 OR p.mulai_kontrak IS NULL)";
} else if (hanya_2018 === "false") {
    // Backward-compatibility: semua kontrak
} else {
    // Default lama: kontrak >= 2018 atau null
    whereClause += " AND (YEAR(p.mulai_kontrak) >= 2018 OR p.mulai_kontrak IS NULL)";
}
```

- [ ] **Step 4: Verifikasi API route via node script atau curl**

Buat assert sederhana atau jalankan script untuk memastikan validitas sintaks.

- [ ] **Step 5: Commit perubahan backend**

```bash
git add src/app/api/gaji-pegawai/mapping/route.js scripts/test-mapping-api-filter.mjs
git commit -m "feat(penggajian): support filter_kontrak query param on mapping api"
```

---

### Task 2: Partisi Kategori Jenis untuk Kontrak < 2018 di `PrintGajiReport.js`

**Files:**
- Modify: `src/components/penggajian/PrintGajiReport.js:256-305`

**Interfaces:**
- Consumes: `result.data` dari API `/api/gaji-pegawai/print` (sudah memiliki `mulai_kontrak`, `kategori_id`, `kategori_jenis`, `kategori_urutan`).
- Produces: `groupsToRender` array berisi grup objek `{ key, label, urutan, items }` yang dirender ke jsPDF autoTable.

- [ ] **Step 1: Review struktur pengelompokan eksisting**

Periksa baris 256-305 di `src/components/penggajian/PrintGajiReport.js` yang saat ini menampung seluruh `< 2018` ke dalam 1 grup `below2018Group`.

- [ ] **Step 2: Implementasi partisi simetris untuk `< 2018` dan `>= 2018`**

Ganti blok pengelompokan di `PrintGajiReport.js` menjadi:

```javascript
        // Determine groups by contract year (< 2018 and >= 2018, both split by category)
        let groupsToRender = [];
        if (groupByContract) {
            const noContractGroup = { key: "NO_CONTRACT", label: "BELUM ADA TMT KONTRAK", items: [] };
            const below2018CategoriesMap = {}; // key -> { key, label, urutan, items }
            const above2018CategoriesMap = {}; // key -> { key, label, urutan, items }

            result.data.forEach(item => {
                const groupInfo = classifyContractGroup(item.mulai_kontrak);
                if (groupInfo.key === "NO_CONTRACT") {
                    noContractGroup.items.push(item);
                } else {
                    const isBelow2018 = groupInfo.key === "BELOW_2018";
                    const targetMap = isBelow2018 ? below2018CategoriesMap : above2018CategoriesMap;
                    const prefixKey = isBelow2018 ? "BELOW_2018" : "2018";
                    const prefixLabel = isBelow2018 ? "DI BAWAH TAHUN 2018" : "TAHUN 2018 KE ATAS";

                    const katNama = item.kategori_jenis ? item.kategori_jenis.toString().trim() : null;
                    const katId = item.kategori_id || "UNMAPPED";
                    const katUrutan = item.kategori_urutan ?? 9999;
                    const catKey = `${prefixKey}_${katId}`;

                    if (!targetMap[catKey]) {
                        targetMap[catKey] = {
                            key: catKey,
                            label: katNama
                                ? `${prefixLabel} - ${katNama.toUpperCase()}`
                                : `${prefixLabel} (BELUM DIMAPPING)`,
                            urutan: katNama ? katUrutan : 999999,
                            items: []
                        };
                    }
                    targetMap[catKey].items.push(item);
                }
            });

            // Urutkan grup kategori berdasarkan urutan kategori lalu nama label
            const sortCategories = (catMap) => Object.values(catMap).sort((a, b) => {
                if (a.urutan !== b.urutan) return a.urutan - b.urutan;
                return a.label.localeCompare(b.label);
            });

            const sortedBelow2018Groups = sortCategories(below2018CategoriesMap);
            const sortedAbove2018Groups = sortCategories(above2018CategoriesMap);

            groupsToRender = [
                ...sortedBelow2018Groups,
                ...sortedAbove2018Groups,
                noContractGroup
            ].filter(g => g.items.length > 0);
        } else {
            groupsToRender = [{ key: "ALL", label: null, items: result.data }];
        }
```

- [ ] **Step 3: Verifikasi sintaks dan dependensi variabel di `PrintGajiReport.js`**

Pastikan variabel `groupsToRender`, `addPageHeader(pdf, group.label)`, penomoran baris (`index + 1`), dan kalkulasi akumulasi `pageTotals` tetap berjalan mulus tanpa referensi variabel yang undefined.

- [ ] **Step 4: Commit perubahan `PrintGajiReport.js`**

```bash
git add src/components/penggajian/PrintGajiReport.js
git commit -m "feat(penggajian): group print gaji by category for contract < 2018"
```

---

### Task 3: Filter Cepat Periode Kontrak pada `MappingJenisModal.jsx`

**Files:**
- Modify: `src/components/penggajian/MappingJenisModal.jsx:58,76,92,311-314,373-385`

**Interfaces:**
- Consumes: User interaction pada kontrol segmented filter.
- Produces: URL param `filter_kontrak` dikirim ke `/api/gaji-pegawai/mapping`.

- [ ] **Step 1: Ubah state filter kontrak**

Ganti:
```javascript
const [hanya2018, setHanya2018] = useState(true);
```
Menjadi:
```javascript
const [filterKontrak, setFilterKontrak] = useState("gte_2018"); // 'all' | 'gte_2018' | 'lt_2018'
```

- [ ] **Step 2: Update `fetchData` dan dependency array**

Di dalam `fetchData`:
```javascript
params.set("filter_kontrak", filterKontrak);
```
Perbarui dependency:
```javascript
}, [search, filterDept, filterKategori, filterKontrak]);
```

- [ ] **Step 3: Perbarui DialogDescription**

Ganti teks deskripsi:
```jsx
<DialogDescription className="text-xs text-slate-500">
    Kelompokkan pegawai kontrak ke dalam kategori (Nakes, Apoteker, Administrasi, dll.) untuk pemisahan halaman print out rekapitulasi gaji kontrak.
</DialogDescription>
```

- [ ] **Step 4: Ganti tombol toggle dengan segmented filter 3 opsi**

Ganti tombol `hanya2018` dengan kontrol 3 tombol:
```jsx
<div className="flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs">
    <button
        type="button"
        onClick={() => setFilterKontrak("all")}
        className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
            filterKontrak === "all" ? "bg-white text-blue-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
        }`}
    >
        Semua Kontrak
    </button>
    <button
        type="button"
        onClick={() => setFilterKontrak("gte_2018")}
        className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
            filterKontrak === "gte_2018" ? "bg-white text-blue-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
        }`}
    >
        Kontrak ≥ 2018
    </button>
    <button
        type="button"
        onClick={() => setFilterKontrak("lt_2018")}
        className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
            filterKontrak === "lt_2018" ? "bg-white text-blue-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
        }`}
    >
        Kontrak &lt; 2018
    </button>
</div>
```

- [ ] **Step 5: Verifikasi rendering UI**

Pastikan tombol responsif dan memicu query ulang dengan parameter `filter_kontrak` yang benar.

- [ ] **Step 6: Commit perubahan UI**

```bash
git add src/components/penggajian/MappingJenisModal.jsx
git commit -m "feat(penggajian): add 3-way contract filter to mapping jenis modal"
```

---

### Task 4: Verifikasi Menyeluruh & Cleanup

**Files:**
- Verify: `src/app/api/gaji-pegawai/mapping/route.js`
- Verify: `src/components/penggajian/PrintGajiReport.js`
- Verify: `src/components/penggajian/MappingJenisModal.jsx`
- Clean: `scripts/test-mapping-api-filter.mjs`

- [ ] **Step 1: Bersihkan script temporary**

```bash
rm -f scripts/test-mapping-api-filter.mjs
```

- [ ] **Step 2: Build atau lint check**

Jalankan: `npm run lint` atau cek sintaks project untuk memastikan tidak ada error kompilasi/syntax JSX.

- [ ] **Step 3: Uji alur cetak dan verifikasi grup**

1. Verifikasi pegawai `< 2018` dapat di-mapping di modal tanpa error.
2. Verifikasi print out:
   - Header grup `< 2018` dengan kategori: `TMT KONTRAK: DI BAWAH TAHUN 2018 - [NAMA KATEGORI]`
   - Header grup `< 2018` tanpa kategori: `TMT KONTRAK: DI BAWAH TAHUN 2018 (BELUM DIMAPPING)`
   - Header grup `>= 2018` tetap normal.
   - Total nominal dan nomor urut independen per halaman grup.

- [ ] **Step 4: Commit final jika ada penyesuaian**

```bash
git status
```
