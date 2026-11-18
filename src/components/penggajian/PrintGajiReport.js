"use client";

/**
 * PrintGajiReport Component
 * Generates a printable salary report matching the provided design
 */

// Format nama bulan Indonesia
const formatBulanIndo = (bulan) => {
    const bulanNama = [
        "",
        "JANUARI",
        "FEBRUARI",
        "MARET",
        "APRIL",
        "MEI",
        "JUNI",
        "JULI",
        "AGUSTUS",
        "SEPTEMBER",
        "OKTOBER",
        "NOVEMBER",
        "DESEMBER",
    ];
    return bulanNama[bulan] || "";
};

// Format currency without symbol for table
const formatNumber = (value) => {
    return new Intl.NumberFormat("id-ID", {
        minimumFractionDigits: 0
    }).format(value);
};

// Default pejabat penandatangan jika pengaturan belum tersimpan
const DEFAULT_SETTINGS = {
    karumkit_nama: "drg. WAHYU ARI PRANANTO, M.A.R.S.",
    karumkit_pangkat: "AJUN KOMISARIS BESAR POLISI",
    karumkit_nip: "NRP 76030927",
    bendahara_nama: "SUNARTI, S. Kep., Ns",
    bendahara_pangkat: "PENDA",
    bendahara_nip: "NIP 197801202014122001",
};

// Render kop instansi + judul laporan pada bagian atas halaman
const drawReportHeader = (pdf, title, periodeBulan, periodeTahun, subLabel = null) => {
    pdf.setFontSize(10);
    pdf.setFont("helvetica", "bold");
    pdf.text("POLRI DAERAH JAWA TIMUR", pdf.internal.pageSize.width / 4, 15, { align: "center" });
    pdf.text("BIDANG KEDOKTERAN DAN KESEHATAN", pdf.internal.pageSize.width / 4, 20, { align: "center" });
    pdf.text("RUMAH SAKIT BHAYANGKARA TK. III NGANJUK", pdf.internal.pageSize.width / 4, 25, { align: "center" });
    const textWidth = pdf.getTextWidth("RUMAH SAKIT BHAYANGKARA TK. III NGANJUK");
    pdf.setLineWidth(0.2);
    pdf.line(pdf.internal.pageSize.width / 4 - textWidth / 2, 26, pdf.internal.pageSize.width / 4 + textWidth / 2, 26);

    pdf.setFontSize(10);
    pdf.text(title, pdf.internal.pageSize.width / 2, 38, { align: "center" });
    pdf.text(`BULAN ${periodeBulan} ${periodeTahun}`, pdf.internal.pageSize.width / 2, 44, { align: "center" });
    pdf.text("RUMAH SAKIT BHAYANGKARA TK. III NGANJUK", pdf.internal.pageSize.width / 2, 50, { align: "center" });

    if (subLabel) {
        pdf.setFontSize(10);
        pdf.setFont("helvetica", "bold");
        pdf.text(subLabel, pdf.internal.pageSize.width / 2, 56, { align: "center" });
    }
};

// Kunci lebar kolom dan kecilkan font sel jika teks melebihi ruang agar tetap 1 baris
const autoFitCellToColumn = (pdf, data, columnStyles) => {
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
};

// Render blok tanda tangan Karumkit & Bendahara di bawah tabel
const drawSignatureBlock = (pdf, settings) => {
    const finalY = pdf.lastAutoTable.finalY + 6;
    const pageHeight = pdf.internal.pageSize.height;
    const pageWidth = pdf.internal.pageSize.width;

    let currentY = finalY;
    if (currentY + 45 > pageHeight) {
        pdf.addPage();
        currentY = 20;
    }

    const leftX = 55;
    const rightX = pageWidth - 55;

    pdf.setFontSize(10);
    pdf.setFont("helvetica", "normal");

    pdf.text("MENGETAHUI", leftX, currentY, { align: "center" });
    pdf.setFont("helvetica", "bold");
    pdf.text("KEPALA RUMAH SAKIT BHAYANGKARA TK. III NGANJUK", leftX, currentY + 5, { align: "center", maxWidth: 75 });

    pdf.setLineWidth(0.2);
    pdf.line(20, currentY + 40, 90, currentY + 40);
    pdf.text((settings.karumkit_nama || "").trim(), leftX, currentY + 39, { align: "center" });
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    const karumkitPangkat = (settings.karumkit_pangkat || "").trim();
    const karumkitNRP = (settings.karumkit_nip || "").replace(/NRP\s+/i, '').trim();
    pdf.text(`${karumkitPangkat} NRP ${karumkitNRP}`, leftX, currentY + 45, { align: "center" });

    pdf.setFontSize(10);
    const today = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase();
    pdf.text(`NGANJUK, ${today}`, rightX, currentY, { align: "center" });
    pdf.setFont("helvetica", "bold");
    pdf.text("BENDAHARA PENGELUARAN", rightX, currentY + 5, { align: "center" });

    pdf.line(pageWidth - 90, currentY + 40, pageWidth - 20, currentY + 40);
    pdf.text((settings.bendahara_nama || "").trim(), rightX, currentY + 39, { align: "center" });
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    const bendaharaPangkat = (settings.bendahara_pangkat || "").trim();
    const bendaharaNIP = (settings.bendahara_nip || "").replace(/NIP\s+/i, '').trim();
    pdf.text(`${bendaharaPangkat} NIP ${bendaharaNIP}`, rightX, currentY + 45, { align: "center" });
};


/**
 * Generate PDF report using autoTable for proper page breaks
 * @param {number} bulan - Month number (1-12)
 * @param {number} tahun - Year
 * @param {string} jenis - Type: 'Gaji' or 'Jasa'
 * @param {string} departemen - Department ID (optional)
 * @param {boolean} groupByContract - Group by contract start date
 */
export const printGajiReport = async (bulan, tahun, jenis = "Gaji", departemen = null, groupByContract = false) => {
    try {
        // Import libraries
        const { jsPDF } = await import("jspdf");
        const { default: autoTable } = await import("jspdf-autotable");

        // Fetch data from API
        const params = new URLSearchParams({
            bulan: bulan.toString(),
            tahun: tahun.toString(),
            jenis
        });
        if (departemen) {
            params.append("departemen", departemen);
        }

        const response = await fetch(`/api/gaji-pegawai/print?${params}`);
        const result = await response.json();

        if (result.status !== "success") {
            throw new Error(result.message || "Gagal mengambil data");
        }

        if (result.data.length === 0) {
            throw new Error("Tidak ada data gaji untuk periode ini");
        }

        const settings = result.settings || DEFAULT_SETTINGS;

        const periodeBulan = formatBulanIndo(result.summary.periode.bulan);
        const periodeTahun = result.summary.periode.tahun;
        const jenisLabel = result.summary.jenis === "Gaji" ? "GAJI TENAGA KONTRAK" : "JASA TENAGA KONTRAK";

        // Create PDF (landscape A4: 297mm x 210mm)
        const pdf = new jsPDF({
            orientation: "l",
            unit: "mm",
            format: "a4",
            compress: true
        });

        // Set font
        pdf.setFont("helvetica", "normal");

        // Helper for text alignment and styling
        const addPageHeader = (pdf, contractSubLabel = null) => {
            drawReportHeader(
                pdf,
                jenisLabel,
                periodeBulan,
                periodeTahun,
                contractSubLabel ? `TMT KONTRAK: ${contractSubLabel}` : null
            );
        };


        // Format contract date label (Month & Year)
        const formatBulanTahunLabel = (dateStr) => {
            if (!dateStr || dateStr === "0000-00-00") return "BELUM ADA KONTRAK";
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return "BELUM ADA KONTRAK";
            return d.toLocaleDateString("id-ID", { month: "long", year: "numeric" }).toUpperCase();
        };

        // Classify contract group based on 2018 cutoff
        const classifyContractGroup = (dateStr) => {
            if (!dateStr || dateStr === "0000-00-00") {
                return { key: "NO_CONTRACT", label: "BELUM ADA TMT KONTRAK" };
            }
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) {
                return { key: "NO_CONTRACT", label: "BELUM ADA TMT KONTRAK" };
            }
            const year = d.getFullYear();
            if (year < 2018) {
                return { key: "BELOW_2018", label: "DI BAWAH TAHUN 2018" };
            } else {
                return { key: "2018_AND_ABOVE", label: "TAHUN 2018 KE ATAS" };
            }
        };

        const formatTanggalShort = (dateStr) => {
            if (!dateStr || dateStr === "0000-00-00") return "-";
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return "-";
            const day = String(d.getDate()).padStart(2, '0');
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const year = d.getFullYear();
            return `${day}/${month}/${year}`;
        };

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

        // Column styles (A4 Landscape = 277mm printable width)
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

        // Column indices for totals
        const jumlahColIdx = groupByContract ? 4 : 3;
        const bpjsKesColIdx = groupByContract ? 5 : 4;
        const bpjsTkColIdx = groupByContract ? 6 : 5;
        const totalColIdx = groupByContract ? 7 : 6;
        const normalHeaderColCount = groupByContract ? 8 : 7;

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

            // Urutkan grup kategori berdasarkan urutan kategori, lalu label
            const sortCategoryGroups = (map) => {
                return Object.values(map).sort((a, b) => {
                    if (a.urutan !== b.urutan) return a.urutan - b.urutan;
                    return a.label.localeCompare(b.label);
                });
            };

            const sortedBelow2018Groups = sortCategoryGroups(below2018CategoriesMap);
            const sortedAbove2018Groups = sortCategoryGroups(above2018CategoriesMap);

            groupsToRender = [
                ...sortedBelow2018Groups,
                ...sortedAbove2018Groups,
                noContractGroup
            ].filter(g => g.items.length > 0);
        } else {
            groupsToRender = [{ key: "ALL", label: null, items: result.data }];
        }

        // Render each group
        for (let gIdx = 0; gIdx < groupsToRender.length; gIdx++) {
            const group = groupsToRender[gIdx];
            if (gIdx > 0) {
                pdf.addPage();
            }

            addPageHeader(pdf, group.label);

            const rows = group.items.map((item, index) => {
                const isGaji = item.jenis && item.jenis.toString().trim().toUpperCase() === "GAJI";
                const bpjsKesehatan = isGaji ? parseFloat(item.bpjs_kesehatan || 0) : 0;
                const bpjsTK = isGaji ? parseFloat(item.bpjs_ketenagakerjaan || 0) : 0;
                const jumlahDiterima = parseFloat(item.gaji) - bpjsKesehatan - bpjsTK;
                
                const isOdd = (index + 1) % 2 !== 0;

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
                    ttd1: isOdd ? `${index + 1}. ............` : "",
                    ttd2: !isOdd ? `${index + 1}. ............` : ""
                };

                if (groupByContract) {
                    rowObj.tgl_kontrak = formatTanggalShort(item.mulai_kontrak);
                }

                return rowObj;
            });

            // Track page totals per group
            const pageTotals = {}; 
            const cumulativeTotals = {}; 
            const lastIndexOnPage = {}; 
            let runningGaji = 0;
            let runningBPJSKes = 0;
            let runningBPJSTK = 0;
            let runningDiterima = 0;

            const startY = group.label ? 58 : 60;

            autoTable(pdf, {
                startY: startY,
                head: head,
                columns: columns,
                body: rows,
                theme: "grid",
                headStyles: {
                    fillColor: [245, 245, 245],
                    textColor: [0, 0, 0],
                    fontStyle: "bold",
                    halign: "center",
                    valign: "middle",
                    lineWidth: 0.1,
                    lineColor: [0, 0, 0],
                    fontSize: 10,
                    cellPadding: { top: 2, bottom: 2, left: 1, right: 1 }
                },
                bodyStyles: {
                    textColor: [0, 0, 0],
                    lineWidth: 0.1,
                    lineColor: [0, 0, 0],
                    fontSize: 10,
                    valign: "middle",
                    cellPadding: 1.5,
                    minCellHeight: 9
                },
                columnStyles: columnStyles,
                tableWidth: 277,
                didParseCell: (data) => {
                    autoFitCellToColumn(pdf, data, columnStyles);
                },
                willDrawCell: (data) => {
                    if (data.section === "foot") {
                        const p = data.pageNumber;
                        const isTotalLastPage = lastIndexOnPage[p] === (group.items.length - 1);
                        const totalsToUse = isTotalLastPage ? cumulativeTotals[p] : pageTotals[p];

                        if (data.column.index === 0) {
                            data.cell.styles.halign = "left";
                            data.cell.styles.fontSize = 10;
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
                                data.cell.styles.fontSize = 10;
                                data.cell.styles.valign = "middle";
                                data.cell.styles.cellPadding = { right: 2, top: 2, bottom: 2 };
                            }
                            if (data.column.index === jumlahColIdx) data.cell.text = [`Rp ${formatNumber(totalsToUse.gaji)}`];
                            if (data.column.index === bpjsKesColIdx) data.cell.text = [`Rp ${formatNumber(totalsToUse.bpjsKes)}`];
                            if (data.column.index === bpjsTkColIdx) data.cell.text = [`Rp ${formatNumber(totalsToUse.bpjsTk)}`];
                            if (data.column.index === totalColIdx) data.cell.text = [`Rp ${formatNumber(totalsToUse.diterima)}`];
                        }
                    }
                },
                didDrawCell: (data) => {
                    if (data.section === "body" && data.column.index === 0) {
                        const p = data.pageNumber;
                        if (!pageTotals[p]) {
                            pageTotals[p] = { gaji: 0, bpjsKes: 0, bpjsTk: 0, diterima: 0 };
                        }
                        
                        const rowData = data.row.raw;
                        const item = rowData.itemRef;
                        const isGaji = item.jenis && item.jenis.toString().trim().toUpperCase() === "GAJI";
                        const gaji = parseFloat(item.gaji || 0);
                        const bpjsKes = isGaji ? parseFloat(item.bpjs_kesehatan || 0) : 0;
                        const bpjsTK = isGaji ? parseFloat(item.bpjs_ketenagakerjaan || 0) : 0;
                        const diterima = gaji - bpjsKes - bpjsTK;

                        pageTotals[p].gaji += gaji;
                        pageTotals[p].bpjsKes += bpjsKes;
                        pageTotals[p].bpjsTk += bpjsTK;
                        pageTotals[p].diterima += diterima;

                        runningGaji += gaji;
                        runningBPJSKes += bpjsKes;
                        runningBPJSTK += bpjsTK;
                        runningDiterima += diterima;
                        
                        cumulativeTotals[p] = {
                            gaji: runningGaji,
                            bpjsKes: runningBPJSKes,
                            bpjsTk: runningBPJSTK,
                            diterima: runningDiterima
                        };

                        lastIndexOnPage[p] = rowData.originalIndex;
                    }

                    if (data.section === "body") {
                        const rowData = data.row.raw;
                        const item = rowData.itemRef;
                        if (item && item.tanda_tangan && String(item.tanda_tangan).trim() !== "") {
                            const isOdd = (rowData.no % 2 !== 0);
                            const isTargetCol = (isOdd && data.column.dataKey === "ttd1") || (!isOdd && data.column.dataKey === "ttd2");
                            if (isTargetCol) {
                                try {
                                    const cell = data.cell;
                                    let imgData = String(item.tanda_tangan).trim();
                                    const format = imgData.includes("image/jpeg") || imgData.includes("image/jpg") ? "JPEG" : "PNG";
                                    
                                    if (!imgData.startsWith("data:image/")) {
                                        imgData = `data:image/png;base64,${imgData}`;
                                    }

                                    pdf.setFillColor(255, 255, 255);
                                    pdf.rect(cell.x + 0.3, cell.y + 0.3, cell.width - 0.6, cell.height - 0.6, 'F');
                                    
                                    pdf.setFontSize(7);
                                    pdf.setFont("helvetica", "normal");
                                    pdf.setTextColor(0, 0, 0);
                                    pdf.text(`${rowData.no}.`, cell.x + 1, cell.y + 3.5);

                                    pdf.addImage(
                                        imgData,
                                        format,
                                        cell.x + 5,
                                        cell.y + 0.5,
                                        cell.width - 6,
                                        cell.height - 1
                                    );
                                } catch (imgError) {
                                    console.error("Gagal menggambar tanda tangan digital:", imgError);
                                }
                            }
                        }
                    }
                },
                didDrawPage: (data) => {
                    if (data.pageNumber > 1 && cumulativeTotals[data.pageNumber - 1]) {
                        const prevTotals = cumulativeTotals[data.pageNumber - 1];
                        const headerY = 20; 
                        const broughtForwardY = 32; 
                        const headerHeight = 12;
                        const rowHeight = 9;
                        
                        const tableColumns = data.table.columns;
                        const marginLeft = data.settings.margin.left;
                        
                        const colX = [];
                        let currentX = marginLeft;
                        tableColumns.forEach(col => {
                            colX.push(currentX);
                            currentX += col.width;
                        });
                        const tableWidth = currentX - marginLeft;
                        
                        pdf.setFontSize(10);
                        pdf.setFont("helvetica", "bold");
                        pdf.setDrawColor(0);
                        pdf.setLineWidth(0.1);

                        tableColumns.forEach((col, i) => {
                            pdf.setFillColor(245, 245, 245);
                            pdf.setDrawColor(0, 0, 0);
                            pdf.setTextColor(0, 0, 0);

                            if (i < normalHeaderColCount) {
                                pdf.rect(colX[i], headerY, col.width, headerHeight, 'FD');
                                const titleText = (col.raw && col.raw.header) || col.title || col.header || "";
                                const headerLines = titleText.split('\n');
                                if (headerLines.length > 1) {
                                    pdf.text(headerLines[0], colX[i] + col.width / 2, headerY + 4.5, { align: "center" });
                                    pdf.text(headerLines[1], colX[i] + col.width / 2, headerY + 8.5, { align: "center" });
                                } else {
                                    pdf.text(titleText, colX[i] + col.width / 2, headerY + 6.5, { align: "center" });
                                }
                            } else if (i === normalHeaderColCount) {
                                const ttdWidth = tableColumns[normalHeaderColCount].width + tableColumns[normalHeaderColCount + 1].width;
                                pdf.setFillColor(245, 245, 245);
                                pdf.setDrawColor(0, 0, 0);
                                pdf.setTextColor(0, 0, 0);
                                pdf.rect(colX[normalHeaderColCount], headerY, ttdWidth, 6, 'FD');
                                pdf.text("TANDA TANGAN", colX[normalHeaderColCount] + ttdWidth / 2, headerY + 4, { align: "center" });

                                pdf.setFillColor(245, 245, 245);
                                pdf.setDrawColor(0, 0, 0);
                                pdf.setTextColor(0, 0, 0);
                                pdf.rect(colX[normalHeaderColCount], headerY + 6, tableColumns[normalHeaderColCount].width, 6, 'FD');
                                pdf.text("1", colX[normalHeaderColCount] + tableColumns[normalHeaderColCount].width / 2, headerY + 10, { align: "center" });

                                pdf.setFillColor(245, 245, 245);
                                pdf.setDrawColor(0, 0, 0);
                                pdf.setTextColor(0, 0, 0);
                                pdf.rect(colX[normalHeaderColCount + 1], headerY + 6, tableColumns[normalHeaderColCount + 1].width, 6, 'FD');
                                pdf.text("2", colX[normalHeaderColCount + 1] + tableColumns[normalHeaderColCount + 1].width / 2, headerY + 10, { align: "center" });
                            }
                        });

                        pdf.setFontSize(10);
                        pdf.setFont("helvetica", "bold");
                        pdf.setFillColor(255, 255, 255);
                        
                        pdf.rect(marginLeft, broughtForwardY, tableWidth, rowHeight, 'FD');
                        pdf.text("JUMLAH PINDAHAN", colX[1] + 2, broughtForwardY + 5, { align: "left" });
                        
                        if (tableColumns[jumlahColIdx]) pdf.text(`Rp ${formatNumber(prevTotals.gaji)}`, colX[jumlahColIdx] + tableColumns[jumlahColIdx].width - 1, broughtForwardY + 5, { align: "right" });
                        if (tableColumns[bpjsKesColIdx]) pdf.text(`Rp ${formatNumber(prevTotals.bpjsKes)}`, colX[bpjsKesColIdx] + tableColumns[bpjsKesColIdx].width - 1, broughtForwardY + 5, { align: "right" });
                        if (tableColumns[bpjsTkColIdx]) pdf.text(`Rp ${formatNumber(prevTotals.bpjsTk)}`, colX[bpjsTkColIdx] + tableColumns[bpjsTkColIdx].width - 1, broughtForwardY + 5, { align: "right" });
                        if (tableColumns[totalColIdx]) pdf.text(`Rp ${formatNumber(prevTotals.diterima)}`, colX[totalColIdx] + tableColumns[totalColIdx].width - 1, broughtForwardY + 5, { align: "right" });
                        
                        let separatorX = marginLeft;
                        tableColumns.forEach((col, i) => {
                            separatorX += col.width;
                            if (i < tableColumns.length - 1) {
                                pdf.line(separatorX, broughtForwardY, separatorX, broughtForwardY + rowHeight);
                            }
                        });
                        
                        pdf.setFont("helvetica", "normal");
                    }
                },
                showFoot: 'everyPage',
                showHead: 'firstPage',
                foot: [[
                    { content: "JUMLAH DIPINDAHKAN", colSpan: groupByContract ? 4 : 3, styles: { halign: "left", fontStyle: "bold", fontSize: 10, cellPadding: { left: 4, top: 2, bottom: 2 } } },
                    { content: "", styles: { halign: "right", fontStyle: "bold", fontSize: 10 } },
                    { content: "", styles: { halign: "right", fontStyle: "bold", fontSize: 10 } },
                    { content: "", styles: { halign: "right", fontStyle: "bold", fontSize: 10 } },
                    { content: "", styles: { halign: "right", fontStyle: "bold", fontSize: 10 } },
                    { content: "", colSpan: 2 }
                ]],
                footStyles: {
                    fillColor: [255, 255, 255],
                    textColor: [0, 0, 0],
                    lineWidth: 0.1,
                    lineColor: [0, 0, 0],
                    fontSize: 10,
                    fontStyle: "bold",
                    valign: "middle",
                    cellPadding: { top: 2, bottom: 2, left: 1, right: 2 }
                },
                margin: { top: 40, bottom: 52, left: 10, right: 10 },
                pageBreak: "auto",
                rowPageBreak: "avoid"
            });

            // Add Footer signatures for this group after table
            drawSignatureBlock(pdf, settings);
        }

        // Preview PDF in new tab
        const blob = pdf.output('blob');
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');

    } catch (error) {
        console.error("Error generating PDF with autoTable:", error);
        throw error;
    }
};

/**
 * Generate PDF rekap tunjangan khusus unit Radiologi
 * @param {number} bulan - Month number (1-12)
 * @param {number} tahun - Year
 */
export const printTunjanganRadiologiReport = async (bulan, tahun) => {
    try {
        const { jsPDF } = await import("jspdf");
        const { default: autoTable } = await import("jspdf-autotable");

        const response = await fetch("/api/gaji-pegawai/tunjangan-radiologi");
        const result = await response.json();

        if (result.status !== "success") {
            throw new Error(result.message || "Gagal mengambil data tunjangan radiologi");
        }

        if (!result.data || result.data.length === 0) {
            throw new Error("Tidak ada data pegawai unit Radiologi");
        }

        const settings = result.settings || DEFAULT_SETTINGS;
        const periodeBulan = formatBulanIndo(parseInt(bulan, 10));

        const pdf = new jsPDF({
            orientation: "l",
            unit: "mm",
            format: "a4",
            compress: true
        });

        pdf.setFont("helvetica", "normal");
        drawReportHeader(pdf, "TUNJANGAN KHUSUS UNIT RADIOLOGI", periodeBulan, tahun);

        const columns = [
            { header: "NO.", dataKey: "no" },
            { header: "NAMA", dataKey: "nama" },
            { header: "NIK", dataKey: "nik" },
            { header: "JABATAN", dataKey: "jabatan" },
            { header: "TUNJANGAN KHUSUS", dataKey: "tunjangan" },
            { header: "1", dataKey: "ttd1" },
            { header: "2", dataKey: "ttd2" }
        ];

        const head = [
            [
                { content: "NO.", rowSpan: 2 },
                { content: "NAMA", rowSpan: 2 },
                { content: "NIK", rowSpan: 2 },
                { content: "JABATAN", rowSpan: 2 },
                { content: "TUNJANGAN KHUSUS", rowSpan: 2 },
                { content: "TANDA TANGAN", colSpan: 2, styles: { halign: "center" } }
            ],
            [
                { content: "1", styles: { halign: "center" } },
                { content: "2", styles: { halign: "center" } }
            ]
        ];

        const columnStyles = {
            no: { halign: "center", cellWidth: 12 },
            nama: { cellWidth: 75 },
            nik: { halign: "center", cellWidth: 32 },
            jabatan: { cellWidth: 52 },
            tunjangan: { halign: "right", cellWidth: 46 },
            ttd1: { halign: "left", cellWidth: 30 },
            ttd2: { halign: "left", cellWidth: 30 }
        };

        let totalTunjangan = 0;
        const rows = result.data.map((item, index) => {
            const nominal = parseFloat(item.tunjangan || 0);
            totalTunjangan += nominal;
            const isOdd = (index + 1) % 2 !== 0;

            return {
                no: index + 1,
                nama: item.nama || "-",
                nik: item.nik || "-",
                jabatan: item.jabatan || "-",
                tunjangan: `Rp ${formatNumber(nominal)}`,
                ttd1: isOdd ? `${index + 1}. ............` : "",
                ttd2: !isOdd ? `${index + 1}. ............` : ""
            };
        });

        autoTable(pdf, {
            startY: 58,
            head: head,
            columns: columns,
            body: rows,
            theme: "grid",
            headStyles: {
                fillColor: [245, 245, 245],
                textColor: [0, 0, 0],
                fontStyle: "bold",
                halign: "center",
                valign: "middle",
                lineWidth: 0.1,
                lineColor: [0, 0, 0],
                fontSize: 10,
                cellPadding: { top: 2, bottom: 2, left: 1, right: 1 }
            },
            bodyStyles: {
                textColor: [0, 0, 0],
                lineWidth: 0.1,
                lineColor: [0, 0, 0],
                fontSize: 10,
                valign: "middle",
                cellPadding: 1.5,
                minCellHeight: 10
            },
            columnStyles: columnStyles,
            tableWidth: 277,
            didParseCell: (data) => {
                autoFitCellToColumn(pdf, data, columnStyles);
            },
            showFoot: "lastPage",
            foot: [[
                { content: "TOTAL", colSpan: 4, styles: { halign: "left", fontStyle: "bold", fontSize: 10, cellPadding: { left: 4, top: 2, bottom: 2 } } },
                { content: `Rp ${formatNumber(totalTunjangan)}`, styles: { halign: "right", fontStyle: "bold", fontSize: 10 } },
                { content: "", colSpan: 2 }
            ]],
            footStyles: {
                fillColor: [255, 255, 255],
                textColor: [0, 0, 0],
                lineWidth: 0.1,
                lineColor: [0, 0, 0],
                fontSize: 10,
                fontStyle: "bold",
                valign: "middle",
                cellPadding: { top: 2, bottom: 2, left: 1, right: 2 }
            },
            margin: { top: 20, bottom: 52, left: 10, right: 10 },
            pageBreak: "auto",
            rowPageBreak: "avoid"
        });

        drawSignatureBlock(pdf, settings);

        window.open(pdf.output("bloburl"), "_blank");
    } catch (error) {
        console.error("Error generating Tunjangan Radiologi PDF:", error);
        throw error;
    }
};
