# Design Specification: Update Font to Arial 12pt on Print Gaji Report

## Overview
Update print out typography in `/dashboard/penggajian/data-gaji` (rendered via `PrintGajiReport.js`) to Arial 12pt across all document sections while maintaining clean alignment on A4 landscape printouts.

## Context & Constraints
- **File**: `src/components/penggajian/PrintGajiReport.js`
- **Engine**: `jsPDF` + `jspdf-autotable`
- **Page Layout**: A4 Landscape (297mm x 210mm), margins 10mm (printable width: 277mm).
- **Font**: Standard PDF sans-serif `helvetica` (PDF Type 1 standard equivalent to Arial) to avoid external TTF asset bundling while guaranteeing sharp client-side rendering.

## Detailed Specifications

### 1. Typography Adjustments
All sections are set to 12pt:
- **Kop Dokumen**:
  - Instansi Header: 12pt bold
  - Periode & Title: 12pt bold
  - Sub-label (TMT Kontrak if present): 12pt bold
- **AutoTable Head (`headStyles`)**:
  - `fontSize: 12`
  - `fontStyle: "bold"`
  - `cellPadding: { top: 2, bottom: 2, left: 1, right: 1 }`
- **AutoTable Body (`bodyStyles`)**:
  - `fontSize: 12`
  - `cellPadding: 1.5`
  - `minCellHeight: 9`
- **AutoTable Foot (`footStyles`, `willDrawCell`, `didDrawPage`)**:
  - `fontSize: 12`
  - Label ("JUMLAH DIPINDAHKAN" / "TOTAL"): 12pt bold
  - Nominal numbers: 12pt bold
  - Continuation headers on page 2+: 12pt bold
- **Footer Tanda Tangan**:
  - Keterangan ("MENGETAHUI", "KEPALA RS", "BENDAHARA"): 12pt bold
  - Tanggal: 12pt regular
  - Nama Pejabat: 12pt bold
  - Pangkat, NRP / NIP: 12pt regular

### 2. Table Column Dimensions (277mm Total Printable Width)
Adjust column widths so larger 12pt numbers (e.g. `Rp 12.345.678`) and titles fit cleanly without truncation:

#### Standard Format (9 Columns - Total 277mm):
- `no`: 10mm (align: center)
- `nama`: 58mm
- `jabatan`: 36mm
- `jumlah`: 30mm (align: right)
- `bpjs_kes`: 27mm (align: right)
- `bpjs_tk`: 27mm (align: right)
- `total`: 31mm (align: right)
- `ttd1`: 29mm (align: left)
- `ttd2`: 29mm (align: left)

#### Grouped By Contract Format (10 Columns - Total 277mm):
- `no`: 8mm (align: center)
- `nama`: 50mm
- `tgl_kontrak`: 22mm (align: center)
- `jabatan`: 32mm
- `jumlah`: 30mm (align: right)
- `bpjs_kes`: 26mm (align: right)
- `bpjs_tk`: 26mm (align: right)
- `total`: 31mm (align: right)
- `ttd1`: 26mm (align: left)
- `ttd2`: 26mm (align: left)

## Verification Plan
1. Open report print modal on `/dashboard/penggajian/data-gaji`.
2. Generate PDF for Standard Format: verify 12pt font rendered across kop, table headers, table body, totals, and signatures without overflow.
3. Generate PDF for Group by Contract: verify 10-column table fits on 277mm printable width with 12pt text and proper page breaks.
4. Check syntax & lint on `src/components/penggajian/PrintGajiReport.js`.
