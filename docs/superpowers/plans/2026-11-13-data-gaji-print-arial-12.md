# Data Gaji Print Arial 12pt Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Update typography and layout in `src/components/penggajian/PrintGajiReport.js` to Arial (Helvetica standard PDF equivalent) 12pt across all print sections (kop, table header, table body, totals, and signatures) with balanced column widths for A4 landscape.

**Architecture:** Modify `PrintGajiReport.js` configuration passed to `jsPDF` and `jspdf-autotable`. Rebalance column width distribution to sum exactly to 277mm printable width while setting 12pt font across headStyles, bodyStyles, footStyles, and custom canvas text calls.

**Tech Stack:** Next.js (React), jsPDF, jspdf-autotable.

## Global Constraints
- Target file: `src/components/penggajian/PrintGajiReport.js`.
- Font: `helvetica` (standard PDF Type 1 equivalent for Arial).
- Font size: `12pt` uniform across kop, table headers, table body, totals, and signatures.
- Printable width: `277mm` (297mm landscape - 20mm margins).
- No new external dependencies or font files.

---

### Task 1: Update Kop Dokumen & Base Font in `PrintGajiReport.js`

**Files:**
- Modify: `src/components/penggajian/PrintGajiReport.js:90-120`

**Interfaces:**
- Consumes: `pdf` instance (`jsPDF`), `settings`, `periodeBulan`, `periodeTahun`, `jenisLabel`
- Produces: `addPageHeader` function rendering all kop text at 12pt bold with `helvetica`

- [ ] **Step 1: Inspect existing header sizing and font calls**

Check lines 94-118 of `src/components/penggajian/PrintGajiReport.js`:
Notice `pdf.setFont("helvetica", "normal")`, `pdf.setFontSize(11)`, `pdf.setFont("arial", "bold")`, and `pdf.setFontSize(10)`.

- [ ] **Step 2: Update `addPageHeader` to use 12pt bold consistently**

Replace lines 98-118 in `src/components/penggajian/PrintGajiReport.js`:
```javascript
        // Helper for text alignment and styling
        const addPageHeader = (pdf, contractSubLabel = null) => {
            pdf.setFontSize(12);
            pdf.setFont("helvetica", "bold");
            pdf.text("POLRI DAERAH JAWA TIMUR", pdf.internal.pageSize.width / 4, 15, { align: "center" });
            pdf.text("BIDANG KEDOKTERAN DAN KESEHATAN", pdf.internal.pageSize.width / 4, 20, { align: "center" });
            pdf.text("RUMAH SAKIT BHAYANGKARA TK. III NGANJUK", pdf.internal.pageSize.width / 4, 25, { align: "center" });
            const textWidth = pdf.getTextWidth("RUMAH SAKIT BHAYANGKARA TK. III NGANJUK");
            pdf.setLineWidth(0.2);
            pdf.line(pdf.internal.pageSize.width / 4 - textWidth / 2, 26, pdf.internal.pageSize.width / 4 + textWidth / 2, 26);

            pdf.setFontSize(12);
            pdf.text(jenisLabel, pdf.internal.pageSize.width / 2, 38, { align: "center" });
            pdf.text(`BULAN ${periodeBulan} ${periodeTahun}`, pdf.internal.pageSize.width / 2, 44, { align: "center" });
            pdf.text("RUMAH SAKIT BHAYANGKARA TK. III NGANJUK", pdf.internal.pageSize.width / 2, 50, { align: "center" });

            if (contractSubLabel) {
                pdf.setFontSize(12);
                pdf.setFont("helvetica", "bold");
                pdf.text(`TMT KONTRAK: ${contractSubLabel}`, pdf.internal.pageSize.width / 2, 56, { align: "center" });
            }
        };
```

- [ ] **Step 3: Verify syntax check**

Run: `node -c src/components/penggajian/PrintGajiReport.js`
Expected: exits with code 0 (no syntax errors).

- [ ] **Step 4: Commit**

```bash
git add src/components/penggajian/PrintGajiReport.js
git commit -m "refactor(penggajian): update print kop to 12pt helvetica"
```

---

### Task 2: Update Table Column Widths, Head Styles, and Body Styles

**Files:**
- Modify: `src/components/penggajian/PrintGajiReport.js:214-236,348-368`

**Interfaces:**
- Consumes: `groupByContract` boolean, `autoTable` function
- Produces: `columnStyles`, `headStyles`, and `bodyStyles` calibrated for 12pt font

- [ ] **Step 1: Update `columnStyles` for standard and contract grouping**

Update `columnStyles` in `src/components/penggajian/PrintGajiReport.js`:
```javascript
        // Column styles (A4 Landscape = 277mm printable width)
        const columnStyles = groupByContract ? {
            no: { halign: "center", cellWidth: 8 },
            nama: { cellWidth: 50 },
            tgl_kontrak: { halign: "center", cellWidth: 22 },
            jabatan: { cellWidth: 32 },
            jumlah: { halign: "right", cellWidth: 30 },
            bpjs_kes: { halign: "right", cellWidth: 26 },
            bpjs_tk: { halign: "right", cellWidth: 26 },
            total: { halign: "right", cellWidth: 31 },
            ttd1: { halign: "left", cellWidth: 26 },
            ttd2: { halign: "left", cellWidth: 26 }
        } : {
            no: { halign: "center", cellWidth: 10 },
            nama: { cellWidth: 58 },
            jabatan: { cellWidth: 36 },
            jumlah: { halign: "right", cellWidth: 30 },
            bpjs_kes: { halign: "right", cellWidth: 27 },
            bpjs_tk: { halign: "right", cellWidth: 27 },
            total: { halign: "right", cellWidth: 31 },
            ttd1: { halign: "left", cellWidth: 29 },
            ttd2: { halign: "left", cellWidth: 29 }
        };
```

- [ ] **Step 2: Update `headStyles` and `bodyStyles` in `autoTable`**

Update `headStyles` and `bodyStyles` in `src/components/penggajian/PrintGajiReport.js`:
```javascript
                headStyles: {
                    fillColor: [245, 245, 245],
                    textColor: [0, 0, 0],
                    fontStyle: "bold",
                    halign: "center",
                    valign: "middle",
                    lineWidth: 0.1,
                    lineColor: [0, 0, 0],
                    fontSize: 12,
                    cellPadding: { top: 2, bottom: 2, left: 1, right: 1 }
                },
                bodyStyles: {
                    textColor: [0, 0, 0],
                    lineWidth: 0.1,
                    lineColor: [0, 0, 0],
                    fontSize: 12,
                    valign: "middle",
                    cellPadding: 1.5,
                    minCellHeight: 9
                },
```

- [ ] **Step 3: Verify syntax check**

Run: `node -c src/components/penggajian/PrintGajiReport.js`
Expected: exits with code 0.

- [ ] **Step 4: Commit**

```bash
git add src/components/penggajian/PrintGajiReport.js
git commit -m "style(penggajian): adjust table column widths and set 12pt bodyStyles"
```

---

### Task 3: Update Table Footer, Brought Forward Totals, and Signatures

**Files:**
- Modify: `src/components/penggajian/PrintGajiReport.js:370-405,475-580,595-625`

**Interfaces:**
- Consumes: `willDrawCell`, `didDrawPage`, `foot`, `footStyles`, `settings`
- Produces: 12pt footer totals, 12pt brought-forward headers on page breaks, and 12pt signatures

- [ ] **Step 1: Update `willDrawCell` foot text sizing**

Update font sizes in `willDrawCell` within `src/components/penggajian/PrintGajiReport.js`:
```javascript
                        if (data.column.index === 0) {
                            data.cell.styles.halign = "left";
                            data.cell.styles.fontSize = 12;
                            data.cell.styles.valign = "middle";
                            data.cell.styles.cellPadding = { left: 4, top: 2, bottom: 2 };
                            
                            if (isTotalLastPage) {
                                data.cell.text = ["TOTAL"];
                            } else {
                                data.cell.text = ["JUMLAH DIPINDAHKAN"];
                            }
                        }

                        if (totalsToUse) {
                            if (data.column.index >= jumlahColIdx && data.column.index <= totalColIdx) {
                                data.cell.styles.halign = "right";
                                data.cell.styles.fontSize = 12;
                                data.cell.styles.valign = "middle";
                                data.cell.styles.cellPadding = { right: 2, top: 2, bottom: 2 };
                            }
                            if (data.column.index === jumlahColIdx) data.cell.text = [`Rp ${formatNumber(totalsToUse.gaji)}`];
                            if (data.column.index === bpjsKesColIdx) data.cell.text = [`Rp ${formatNumber(totalsToUse.bpjsKes)}`];
                            if (data.column.index === bpjsTkColIdx) data.cell.text = [`Rp ${formatNumber(totalsToUse.bpjsTk)}`];
                            if (data.column.index === totalColIdx) data.cell.text = [`Rp ${formatNumber(totalsToUse.diterima)}`];
                        }
```

- [ ] **Step 2: Update `didDrawPage` headers and `foot` / `footStyles`**

In `didDrawPage` of `autoTable`:
- Change `pdf.setFontSize(7.5)` to `pdf.setFontSize(12)` for repeated column header texts.
- Change `pdf.setFontSize(8)` to `pdf.setFontSize(12)` for "JUMLAH PINDAHAN".
- Adjust `rowHeight` to `9` to fit 12pt text comfortably.

In `foot` definition:
- Change `fontSize: 8` and `fontSize: 7.5` to `fontSize: 12`.
In `footStyles`:
- Change `fontSize: 7.5` to `fontSize: 12`.

- [ ] **Step 3: Update Footer Signatures to 12pt**

In the signature block after `autoTable`:
```javascript
            pdf.setFontSize(12);
            pdf.setFont("helvetica", "normal");
            
            pdf.text("MENGETAHUI", 40, currentY, { align: "center" });
            pdf.setFont("helvetica", "bold");
            pdf.text("KEPALA RUMAH SAKIT BHAYANGKARA TK. III NGANJUK", 40, currentY + 5, { align: "center", maxWidth: 65 });
            
            pdf.setLineWidth(0.2);
            pdf.line(10, currentY + 40, 70, currentY + 40);
            pdf.text(settings.karumkit_nama, 40, currentY + 39, { align: "center" });
            pdf.setFont("helvetica", "normal");
            pdf.setFontSize(12);
            const karumkitNRP = settings.karumkit_nip.replace(/NRP\s+/i, '');
            pdf.text(`${settings.karumkit_pangkat} NRP ${karumkitNRP}`, 40, currentY + 45, { align: "center" });

            pdf.setFontSize(12);
            const today = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase();
            pdf.text(`NGANJUK, ${today}`, pageWidth - 40, currentY, { align: "center" });
            pdf.setFont("helvetica", "bold");
            pdf.text("BENDAHARA PENGELUARAN", pageWidth - 40, currentY + 5, { align: "center" });
            
            pdf.line(pageWidth - 70, currentY + 40, pageWidth - 10, currentY + 40);
            pdf.text(settings.bendahara_nama, pageWidth - 40, currentY + 39, { align: "center" });
            pdf.setFont("helvetica", "normal");
            pdf.setFontSize(12);
            const bendaharaNIP = settings.bendahara_nip.replace(/NIP\s+/i, '');
            pdf.text(`${settings.bendahara_pangkat} NIP ${bendaharaNIP}`, pageWidth - 40, currentY + 45, { align: "center" });
```

- [ ] **Step 4: Verify syntax check**

Run: `node -c src/components/penggajian/PrintGajiReport.js`
Expected: exits with code 0.

- [ ] **Step 5: Commit**

```bash
git add src/components/penggajian/PrintGajiReport.js
git commit -m "style(penggajian): update totals and signatures font size to 12pt"
```

---

### Task 4: Linting & Verification

**Files:**
- Modify: `src/components/penggajian/PrintGajiReport.js`

- [ ] **Step 1: Run linter on `PrintGajiReport.js`**

Run: `npx eslint src/components/penggajian/PrintGajiReport.js`
Expected: No lint errors or warnings.

- [ ] **Step 2: Update graphify graph**

Run: `python3 -m graphify.cli update .` or note AST update.

- [ ] **Step 3: Verification with build check**

Run: `npm run build` or targeted lint check to verify no bundle/compilation regressions.
