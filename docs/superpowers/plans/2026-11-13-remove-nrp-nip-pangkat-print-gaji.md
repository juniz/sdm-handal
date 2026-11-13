# Remove Pangkat and NIP/NRP Columns from Gaji Printout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove unused Pangkat and NIP/NRP columns from salary report printout and redistribute column widths to Nama and Jabatan.

**Architecture:** Update `PrintGajiReport.js` table configuration (`columns`, `head`, `columnStyles`), remove unused properties from row data mapper, adjust column indices for totals calculation, and update footer colspan.

**Tech Stack:** Next.js (React), jsPDF, jspdf-autotable.

## Global Constraints
- Target file: `src/components/penggajian/PrintGajiReport.js`
- Total table width must remain 277 mm for A4 landscape.
- Standar format and Kelompok Kontrak format must both remain functional.
- Zero extra dependencies, minimal diff.

---

### Task 1: Update Columns, Header, and Column Styles Definition

**Files:**
- Modify: `src/components/penggajian/PrintGajiReport.js:157-248`

**Interfaces:**
- Consumes: `groupByContract` (boolean)
- Produces: `columns`, `head`, and `columnStyles` without `pangkat` and `nip`.

- [ ] **Step 1: Edit columns and head in PrintGajiReport.js**

Remove `pangkat` and `nip` from `columns` and `head`:

```javascript
        // Prepare table columns definition
        const columns = groupByContract ? [
            { header: "NO.", dataKey: "no" },
            { header: "NAMA", dataKey: "nama" },
            { header: "TGL\nKONTRAK", dataKey: "tgl_kontrak" },
            { header: "JABATAN", dataKey: "jabatan" },
            { header: "JUMLAH", dataKey: "jumlah" },
            { header: "BPJS\nKESEHATAN", dataKey: "bpjs_kes" },
            { header: "BPJS\nTENAGA KERJA", dataKey: "bpjs_tk" },
            { header: "JUMLAH\nDITERIMA", dataKey: "total" },
            { header: "1", dataKey: "ttd1" },
            { header: "2", dataKey: "ttd2" }
        ] : [
            { header: "NO.", dataKey: "no" },
            { header: "NAMA", dataKey: "nama" },
            { header: "JABATAN", dataKey: "jabatan" },
            { header: "JUMLAH", dataKey: "jumlah" },
            { header: "BPJS\nKESEHATAN", dataKey: "bpjs_kes" },
            { header: "BPJS\nTENAGA KERJA", dataKey: "bpjs_tk" },
            { header: "JUMLAH\nDITERIMA", dataKey: "total" },
            { header: "1", dataKey: "ttd1" },
            { header: "2", dataKey: "ttd2" }
        ];

        const head = groupByContract ? [
            [
                { content: "NO.", rowSpan: 2 },
                { content: "NAMA", rowSpan: 2 },
                { content: "TGL\nKONTRAK", rowSpan: 2 },
                { content: "JABATAN", rowSpan: 2 },
                { content: "JUMLAH", rowSpan: 2 },
                { content: "BPJS\nKESEHATAN", rowSpan: 2 },
                { content: "BPJS\nTENAGA KERJA", rowSpan: 2 },
                { content: "JUMLAH\nDITERIMA", rowSpan: 2 },
                { content: "TANDA TANGAN", colSpan: 2, styles: { halign: "center" } }
            ],
            [
                { content: "1", styles: { halign: "center" } },
                { content: "2", styles: { halign: "center" } }
            ]
        ] : [
            [
                { content: "NO.", rowSpan: 2 },
                { content: "NAMA", rowSpan: 2 },
                { content: "JABATAN", rowSpan: 2 },
                { content: "JUMLAH", rowSpan: 2 },
                { content: "BPJS\nKESEHATAN", rowSpan: 2 },
                { content: "BPJS\nTENAGA KERJA", rowSpan: 2 },
                { content: "JUMLAH\nDITERIMA", rowSpan: 2 },
                { content: "TANDA TANGAN", colSpan: 2, styles: { halign: "center" } }
            ],
            [
                { content: "1", styles: { halign: "center" } },
                { content: "2", styles: { halign: "center" } }
            ]
        ];
```

- [ ] **Step 2: Update columnStyles widths in PrintGajiReport.js**

Redistribute the freed widths (28 mm for Standard, 27 mm for GroupByContract) to `nama` and `jabatan`:

```javascript
        // Column styles (A4 Landscape = 277mm)
        const columnStyles = groupByContract ? {
            no: { halign: "center", cellWidth: 10 },
            nama: { cellWidth: 54 },
            tgl_kontrak: { halign: "center", cellWidth: 22 },
            jabatan: { cellWidth: 36 },
            jumlah: { halign: "right", cellWidth: 26 },
            bpjs_kes: { halign: "right", cellWidth: 24 },
            bpjs_tk: { halign: "right", cellWidth: 24 },
            total: { halign: "right", cellWidth: 26 },
            ttd1: { halign: "left", cellWidth: 27.5 },
            ttd2: { halign: "left", cellWidth: 27.5 }
        } : {
            no: { halign: "center", cellWidth: 12 },
            nama: { cellWidth: 61 },
            jabatan: { cellWidth: 38 },
            jumlah: { halign: "right", cellWidth: 28 },
            bpjs_kes: { halign: "right", cellWidth: 26 },
            bpjs_tk: { halign: "right", cellWidth: 26 },
            total: { halign: "right", cellWidth: 28 },
            ttd1: { halign: "left", cellWidth: 29 },
            ttd2: { halign: "left", cellWidth: 29 }
        };
```

- [ ] **Step 3: Verify syntax of modified table definitions**

Run: `node -c src/components/penggajian/PrintGajiReport.js`
Expected: Process exits with 0.

- [ ] **Step 4: Commit Task 1 changes**

```bash
git add src/components/penggajian/PrintGajiReport.js
git commit -m "refactor(penggajian): remove pangkat and nip from print table column definitions"
```

---

### Task 2: Update Row Mapper, Column Totals Indices, and Footer ColSpan

**Files:**
- Modify: `src/components/penggajian/PrintGajiReport.js:249-255, 322-337, 575-582`

**Interfaces:**
- Consumes: `rows`, `groupByContract`
- Produces: Correct totals calculation indices and footer layout.

- [ ] **Step 1: Update column indices for totals**

In lines ~249-254 of `src/components/penggajian/PrintGajiReport.js`:

```javascript
        // Column indices for totals
        const jumlahColIdx = groupByContract ? 4 : 3;
        const bpjsKesColIdx = groupByContract ? 5 : 4;
        const bpjsTkColIdx = groupByContract ? 6 : 5;
        const totalColIdx = groupByContract ? 7 : 6;
        const normalHeaderColCount = groupByContract ? 8 : 7;
```

- [ ] **Step 2: Clean rowObj mapping**

Remove `pangkat` and `nip` keys in `rows` mapping (around lines 322-336):

```javascript
                const rowObj = {
                    originalIndex: index,
                    itemRef: item,
                    no: index + 1,
                    nama: item.nama || "-",
                    jabatan: item.jabatan || "-",
                    jumlah: `Rp ${formatNumber(item.gaji)}`,
                    bpjs_kes: `Rp ${formatNumber(bpjsKesehatan)}`,
                    bpjs_tk: `Rp ${formatNumber(bpjsTK)}`,
                    total: `Rp ${formatNumber(jumlahDiterima)}`,
                    ttd1: isOdd ? `${index + 1}. ....................` : "",
                    ttd2: !isOdd ? `${index + 1}. ....................` : ""
                };
```

- [ ] **Step 3: Update foot colSpan**

Update footer `colSpan` for `"JUMLAH DIPINDAHKAN"` (around line 576):

```javascript
                foot: [[
                    { content: "JUMLAH DIPINDAHKAN", colSpan: groupByContract ? 4 : 3, styles: { halign: "left", fontStyle: "bold", fontSize: 8, cellPadding: { left: 5, top: 2, bottom: 2 } } },
                    { content: "", styles: { halign: "right", fontStyle: "bold", fontSize: 7.5 } },
                    { content: "", styles: { halign: "right", fontStyle: "bold", fontSize: 7.5 } },
                    { content: "", styles: { halign: "right", fontStyle: "bold", fontSize: 7.5 } },
                    { content: "", styles: { halign: "right", fontStyle: "bold", fontSize: 7.5 } },
                    { content: "", colSpan: 2 }
                ]],
```

- [ ] **Step 4: Syntax and lint check**

Run: `node -c src/components/penggajian/PrintGajiReport.js`
Expected: Process exits with 0.

- [ ] **Step 5: Commit Task 2 changes**

```bash
git add src/components/penggajian/PrintGajiReport.js
git commit -m "fix(penggajian): adjust row mapper and footer indices for gaji print report"
```
