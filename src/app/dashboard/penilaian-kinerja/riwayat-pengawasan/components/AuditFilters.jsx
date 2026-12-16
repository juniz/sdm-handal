"use client";

import React from "react";
import { Filter, Search, X, Download, AlertTriangle, Printer, CheckCheck, Loader2, ChevronsUpDown } from "lucide-react";
import { SearchableSelect } from "@/components/ui/searchable-select";

const DEFAULT_MONTHS = [
	{ value: "01", label: "Januari" },
	{ value: "02", label: "Februari" },
	{ value: "03", label: "Maret" },
	{ value: "04", label: "April" },
	{ value: "05", label: "Mei" },
	{ value: "06", label: "Juni" },
	{ value: "07", label: "Juli" },
	{ value: "08", label: "Agustus" },
	{ value: "09", label: "September" },
	{ value: "10", label: "Oktober" },
	{ value: "11", label: "November" },
	{ value: "12", label: "Desember" },
];

const DEFAULT_YEARS = ["2024", "2025", "2026", "2027"];
const PAGE_LIMITS = [10, 25, 50, 100];

const STATUS_OPTIONS = [
	{ id: "ALL", label: "Semua Pegawai", icon: null, activeClass: "bg-slate-900 text-white shadow-xs" },
	{ id: "ANOMALI", label: "Perlu Audit (Gap > 0)", icon: AlertTriangle, activeClass: "bg-rose-600 text-white shadow-xs" },
	{ id: "PENDING", label: "Ada Pending", icon: null, activeClass: "bg-amber-600 text-white shadow-xs" },
	{ id: "REVISI", label: "Ada Revisi", icon: null, activeClass: "bg-orange-600 text-white shadow-xs" },
	{ id: "DRAFT", label: "Ada Draft", icon: null, activeClass: "bg-slate-700 text-white shadow-xs" },
	{ id: "UNFINISHED", label: "Belum Selesai (Semua)", icon: null, activeClass: "bg-indigo-600 text-white shadow-xs" },
];

export default function AuditFilters({
	month,
	setMonth,
	year,
	setYear,
	departemen,
	setDepartemen,
	sttsKerja,
	setSttsKerja,
	searchNama,
	setSearchNama,
	limit = 10,
	setLimit,
	statusFilter = "ALL",
	setStatusFilter,
	onExportCsv,
	onPrintReport,
	onAutoApproveClick,
	isAutoApproving = false,
	departemenList = [],
	sttsKerjaList = [],
	MONTHS = DEFAULT_MONTHS,
	YEARS = DEFAULT_YEARS,
}) {
	const deptOptions = [
		{ value: "ALL", label: "Semua Departemen" },
		...departemenList.map((d) => ({
			value: d.nama,
			label: d.nama,
			sublabel: d.dep_id ? `Kode: ${d.dep_id}` : undefined,
		})),
	];
	return (
		<div className="bg-white border border-slate-200/80 p-5 rounded-2xl shadow-sm space-y-4 print:hidden transition-shadow duration-200 hover:shadow-md">
			{/* Top Bar: Title, Actions, and Status Filter Pills */}
			<div className="space-y-3 border-b border-slate-100 pb-3">
				{/* Baris A: Title and Action Controls */}
				<div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
					<div className="flex items-center gap-2">
						<Filter className="w-4 h-4 text-sky-600 shrink-0" />
						<span className="font-bold text-xs uppercase tracking-widest text-slate-700 font-mono">
							Filter & Pencarian
						</span>
					</div>

					{/* Right Side: Page Size & Actions */}
					<div className="flex flex-wrap items-center gap-2">
						<div className="inline-flex items-center gap-1.5 h-9 shrink-0 text-xs text-slate-500 font-mono">
							<span>Baris:</span>
							<div className="relative">
								<select
									value={limit}
									onChange={(e) => setLimit && setLimit(Number(e.target.value))}
									className="h-9 appearance-none bg-slate-50 border border-slate-200 rounded-lg pl-2.5 pr-7 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer"
								>
									{PAGE_LIMITS.map((lim) => (
										<option key={lim} value={lim}>
											{lim}
										</option>
									))}
								</select>
								<ChevronsUpDown className="absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
							</div>
						</div>
						{onAutoApproveClick && (
							<button
								type="button"
								onClick={onAutoApproveClick}
								disabled={isAutoApproving}
								className="h-9 px-3.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold rounded-lg text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-xs active:scale-95 transition-all"
								title="Auto Approve seluruh status draft & pending supervisor di bulan terpilih"
							>
								{isAutoApproving ? (
									<Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
								) : (
									<CheckCheck className="w-3.5 h-3.5 text-white shrink-0" />
								)}
								<span>Auto-Approve Bulan Ini</span>
							</button>
						)}
						{onPrintReport && (
							<button
								type="button"
								onClick={onPrintReport}
								className="h-9 px-3.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-xs active:scale-95 transition-all"
								title="Cetak Laporan Audit (A4 Landscape)"
							>
								<Printer className="w-3.5 h-3.5 text-white shrink-0" />
								<span>Cetak (A4)</span>
							</button>
						)}
						{onExportCsv && (
							<button
								type="button"
								onClick={onExportCsv}
								className="h-9 px-3.5 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200/80 font-bold rounded-lg text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-xs active:scale-95 transition-all"
								title="Ekspor data audit ke format CSV"
							>
								<Download className="w-3.5 h-3.5 text-sky-600 shrink-0" />
								<span>Export CSV</span>
							</button>
						)}
					</div>
				</div>

				{/* Baris B: Status Filter Pills */}
				<div className="flex flex-wrap items-center gap-1.5">
					{STATUS_OPTIONS.map((opt) => {
						const Icon = opt.icon;
						const isActive = statusFilter === opt.id;
						return (
							<button
								key={opt.id}
								type="button"
								onClick={() => setStatusFilter && setStatusFilter(opt.id)}
								title={opt.label}
								className={`h-8 px-2.5 text-xs font-semibold rounded-lg inline-flex items-center gap-1 whitespace-nowrap transition-all cursor-pointer ${
									isActive
										? opt.activeClass
										: "bg-slate-100 text-slate-600 hover:bg-slate-200"
								}`}
							>
								{Icon && <Icon className="w-3 h-3 shrink-0" />}
								<span>{opt.label}</span>
							</button>
						);
					})}
				</div>
			</div>

			{/* Filter Controls Grid */}
			<div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
				{/* Bulan Selector */}
				<div className="space-y-1.5">
					<label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono block">
						Bulan
					</label>
					<div className="relative">
						<select
							value={month}
							onChange={(e) => setMonth(e.target.value)}
							className="w-full h-10 appearance-none px-3.5 pr-9 py-0 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/10 focus:bg-white text-sm font-semibold text-slate-700 cursor-pointer transition-all"
						>
							{MONTHS.map((m) => (
								<option key={m.value} value={m.value}>
									{m.label}
								</option>
							))}
						</select>
						<ChevronsUpDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 shrink-0 opacity-55 text-slate-400 pointer-events-none" />
					</div>
				</div>

				{/* Tahun Selector */}
				<div className="space-y-1.5">
					<label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono block">
						Tahun
					</label>
					<div className="relative">
						<select
							value={year}
							onChange={(e) => setYear(e.target.value)}
							className="w-full h-10 appearance-none px-3.5 pr-9 py-0 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/10 focus:bg-white text-sm font-semibold text-slate-700 cursor-pointer transition-all"
						>
							{YEARS.map((y) => (
								<option key={y} value={y}>
									{y}
								</option>
							))}
						</select>
						<ChevronsUpDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 shrink-0 opacity-55 text-slate-400 pointer-events-none" />
					</div>
				</div>

				{/* Departemen Filter (Searchable) */}
				<div className="space-y-1.5">
					<label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono block">
						Departemen
					</label>
					<SearchableSelect
						options={deptOptions}
						value={departemen}
						onChange={(val) => setDepartemen(val)}
						placeholder="Pilih Departemen..."
						className="h-10 py-0"
					/>
				</div>

				{/* Status Kerja Filter */}
				<div className="space-y-1.5">
					<label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono block">
						Status Kerja
					</label>
					<div className="relative">
						<select
							value={sttsKerja}
							onChange={(e) => setSttsKerja(e.target.value)}
							className="w-full h-10 appearance-none px-3.5 pr-9 py-0 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/10 focus:bg-white text-sm font-semibold text-slate-700 cursor-pointer transition-all"
						>
							<option value="ALL">Semua Status Kerja</option>
							{sttsKerjaList.map((s) => (
								<option key={s.stts} value={s.stts}>
									{s.ktg || s.stts}
								</option>
							))}
						</select>
						<ChevronsUpDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 shrink-0 opacity-55 text-slate-400 pointer-events-none" />
					</div>
				</div>

				{/* Search Nama / NIK */}
				<div className="space-y-1.5">
					<label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono block">
						Cari Nama / NIK
					</label>
					<div className="relative">
						<Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
						<input
							type="text"
							aria-label="Cari nama atau NIK pegawai"
							placeholder="Cari..."
							value={searchNama}
							onChange={(e) => setSearchNama(e.target.value)}
							className="w-full h-10 pl-9 pr-8 py-0 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/10 focus:bg-white text-sm font-semibold text-slate-700 transition-all"
						/>
						{searchNama && (
							<button
								type="button"
								onClick={() => setSearchNama("")}
								className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
								title="Hapus pencarian"
							>
								<X className="w-3.5 h-3.5" />
							</button>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}
