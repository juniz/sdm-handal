# Ukuran Kolom Tabel Fix pada Cetak Laporan Gaji Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mengunci lebar kolom tabel (`277mm` total) dan mencegah teks turun baris (wrapping) pada hasil cetak PDF rekapitulasi gaji (`PrintGajiReport.js`).

**Architecture:** Menyesuaikan proporsi `columnStyles` di `PrintGajiReport.js` agar sesuai dengan lebar teks aktual pada font 10pt, memendekkan titik placeholder tanda tangan menjadi 12 titik (`............`), menetapkan `tableWidth: 277`, dan menambahkan hook `didParseCell` untuk mengecilkan `fontSize` secara proporsional khusus pada sel yang teksnya melebihi lebar kolom.

**Tech Stack:** JavaScript, jsPDF, jspdf-autotable.

## Global Constraints

- Total lebar kolom pada `groupByContract = true` maupun `groupByContract = false` harus tepat `277mm`.
- Setiap baris isi (`body`) wajib tampil 1 baris (`cell.text.length === 1`) tanpa memotong teks (`...`).
- Titik-titik tanda tangan adalah 12 titik (`............`).

---

### Task 1: Terapkan Proporsi Lebar Kolom Fix & Auto-Fit Sel di `PrintGajiReport.js`

**Files:**
- Modify: `src/components/penggajian/PrintGajiReport.js:211-234,325-326,347-406`

**Interfaces:**
- Consumes: `printGajiReport(bulan, tahun, jenis, departemen, groupByContract)`
- Produces: Tabel PDF dengan lebar kolom konsisten dan tinggi baris 1 baris fix.

- [ ] **Step 1: Perbarui `columnStyles` di `src/components/penggajian/PrintGajiReport.js`**

Ubah `columnStyles` (baris 212–233) menjadi:

```javascript
        const columnStyles = groupByContract ? {
            no: { halign: "center", cellWidth: 10 },
            nama: { cellWidth: 54 },
            tgl_kontrak: { halign: "center", cellWidth: 21 },
            jabatan: { cellWidth: 42 },
            jumlah: { halign: "right", cellWidth: 27 },
            bpjs_kes: { halign: "right", cellWidth: 23 },
            bpjs_tk: { halign: "right", cellWidth: 29 },
            total: { halign: "right", cellWidth: 27 },
            ttd1: { halign: "left", cellWidth: 22 },
            ttd2: { halign: "left", cellWidth: 22 }
        } : {
            no: { halign: "center", cellWidth: 10 },
            nama: { cellWidth: 63 },
            jabatan: { cellWidth: 48 },
            jumlah: { halign: "right", cellWidth: 28 },
            bpjs_kes: { halign: "right", cellWidth: 24 },
            bpjs_tk: { halign: "right", cellWidth: 30 },
            total: { halign: "right", cellWidth: 28 },
            ttd1: { halign: "left", cellWidth: 23 },
            ttd2: { halign: "left", cellWidth: 23 }
        };
```

- [ ] **Step 2: Pendekkan titik placeholder tanda tangan (`ttd1` & `ttd2`)**

Pada pemetaan `rows` (baris 325–326), ubah 20 titik menjadi 12 titik:

```javascript
                    ttd1: isOdd ? `${index + 1}. ............` : "",
                    ttd2: !isOdd ? `${index + 1}. ............` : ""
```

- [ ] **Step 3: Tambahkan `tableWidth: 277` dan hook `didParseCell` pada `autoTable`**

Pada pemanggilan `autoTable(pdf, { ... })`:
1. Tambahkan `tableWidth: 277`.
2. Tambahkan `didParseCell`:

```javascript
                tableWidth: 277,
                didParseCell: (data) => {
                    const colKey = data.column.dataKey;
                    const colCfg = columnStyles[colKey];
                    if (colCfg && colCfg.cellWidth && data.cell.colSpan === 1) {
                        data.cell.styles.cellWidth = colCfg.cellWidth;
                        const padObj = data.cell.styles.cellPadding;
                        const hPad = typeof padObj === "number"
                            ? padObj * 2
                            : ((padObj?.left ?? 1.5) + (padObj?.right ?? 1.5));
                        const availWidth = colCfg.cellWidth - hPad - 0.5;
                        const rawLines = Array.isArray(data.cell.text) ? data.cell.text : [String(data.cell.text || "")];
                        pdf.setFont("helvetica", data.cell.styles.fontStyle || "normal");
                        pdf.setFontSize(data.cell.styles.fontSize || 10);
                        let maxLineWidth = 0;
                        for (const line of rawLines) {
                            const w = pdf.getTextWidth(line);
                            if (w > maxLineWidth) maxLineWidth = w;
                        }
                        if (maxLineWidth > availWidth && maxLineWidth > 0) {
                            const scaled = Math.max(6.5, Math.floor(((data.cell.styles.fontSize || 10) * (availWidth / maxLineWidth)) * 10) / 10);
                            data.cell.styles.fontSize = scaled;
                        }
                    }
                },
```

- [ ] **Step 4: Verifikasi dengan simulasi `autoTable` di Node & cek sintaks**

Jalankan `node -c src/components/penggajian/PrintGajiReport.js` dan simulasi `autoTable` menggunakan data ekstrem (`"dr. CHRISTIAN SETIAWAN Sp. JP FIHA AIFO-K"`, `"STAF JANGUM / TEKNIK ELEKTROMEDIKA"`, `"100. ............"`) untuk memastikan semua sel `body` memiliki `cell.text.length === 1` dan lebar kolom persis sesuai `columnStyles`.

- [ ] **Step 5: Commit perubahan**

```bash
git add src/components/penggajian/PrintGajiReport.js
git commit -m "fix(penggajian): lock fixed column widths and auto-fit long cell text in print gaji report"
```
