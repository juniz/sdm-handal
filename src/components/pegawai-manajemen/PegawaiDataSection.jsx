"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
	Plus,
	Pencil,
	Trash2,
	Loader2,
	Users,
	Search,
	ChevronLeft,
	ChevronRight,
	MoreHorizontal,
	BarChart3,
	Zap,
	Info,
	Bug,
	Briefcase,
	Award,
	SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { getClientToken } from "@/lib/client-auth";
import PegawaiFormDialog from "./PegawaiFormDialog";
import EvaluasiFormDialog from "./EvaluasiFormDialog";
import PencapaianFormDialog from "./PencapaianFormDialog";
import RumusRemunerasiDialog from "./RumusRemunerasiDialog";
import DebugPersentaseDialog from "./DebugPersentaseDialog";

const formatDateIndo = (dateStr) => {
	if (!dateStr || (typeof dateStr === "string" && dateStr.startsWith("0000-00-00"))) return "-";
	const d = new Date(dateStr);
	if (isNaN(d.getTime())) return "-";
	return d.toLocaleDateString("id-ID", {
		day: "numeric",
		month: "short",
		year: "numeric",
	});
};

export default function PegawaiDataSection() {
	const [data, setData] = useState([]);
	const [loading, setLoading] = useState(true);
	const [search, setSearch] = useState("");
	const [departemen, setDepartemen] = useState("all");
	const [sttsAktif, setSttsAktif] = useState("AKTIF");
	const [jenisPegawai, setJenisPegawai] = useState("all");
	const [page, setPage] = useState(1);
	const [pagination, setPagination] = useState({
		page: 1,
		limit: 20,
		total: 0,
		totalPages: 0,
	});
	const [totalAggregate, setTotalAggregate] = useState(0);
	const [stats, setStats] = useState({
		total_aktif: 0,
		polri: 0,
		pns: 0,
		non_pns_polri: 0,
	});
	const [showForm, setShowForm] = useState(false);
	const [showDelete, setShowDelete] = useState(false);
	const [showEvaluasiForm, setShowEvaluasiForm] = useState(false);
	const [showPencapaianForm, setShowPencapaianForm] = useState(false);
	const [showRumusDialog, setShowRumusDialog] = useState(false);
	const [showDebugDialog, setShowDebugDialog] = useState(false);
	const [selectedPegawai, setSelectedPegawai] = useState(null);
	const [refs, setRefs] = useState({
		departemen: [],
		pendidikan: [],
		bidang: [],
		sttsWp: [],
		sttsKerja: [],
		bank: [],
		jnjJabatan: [],
		kelompokJabatan: [],
		resikoKerja: [],
		emergencyIndex: [],
	});

	const fetchPegawai = useCallback(async () => {
		try {
			setLoading(true);
			const token = getClientToken();
			const headers = {};
			if (token) headers["Authorization"] = `Bearer ${token}`;

			const params = new URLSearchParams();
			if (search) params.set("search", search);
			if (departemen && departemen !== "all")
				params.set("departemen", departemen);
			if (sttsAktif && sttsAktif !== "all") params.set("stts_aktif", sttsAktif);
			if (jenisPegawai && jenisPegawai !== "all")
				params.set("jenis_pegawai", jenisPegawai);
			params.set("page", page);
			params.set("limit", "20");

			const res = await fetch(`/api/pegawai-manajemen?${params}`, { headers });
			const result = await res.json();

			if (res.ok) {
				setData(result.data || []);
				setPagination(result.pagination || {});
				setTotalAggregate(result.meta?.total_aggregate_index || 0);
				if (result.stats) {
					setStats(result.stats);
				}
			} else {
				toast.error(result.message || "Gagal mengambil data");
			}
		} catch (err) {
			console.error(err);
			toast.error("Terjadi kesalahan");
		} finally {
			setLoading(false);
		}
	}, [search, departemen, sttsAktif, jenisPegawai, page]);

	const fetchRefs = useCallback(async () => {
		const token = getClientToken();
		const headers = {};
		if (token) headers["Authorization"] = `Bearer ${token}`;

		const endpoints = [
			["departemen", "/api/departemen"],
			["pendidikan", "/api/pendidikan"],
			["bidang", "/api/bidang"],
			["sttsWp", "/api/stts-wp"],
			["sttsKerja", "/api/stts-kerja"],
			["bank", "/api/bank"],
			["jnjJabatan", "/api/pegawai-manajemen/jnj-jabatan"],
			["kelompokJabatan", "/api/pegawai-manajemen/kelompok-jabatan"],
			["resikoKerja", "/api/pegawai-manajemen/resiko-kerja"],
			["emergencyIndex", "/api/pegawai-manajemen/emergency-index"],
		];

		const results = {};
		for (const [key, url] of endpoints) {
			try {
				const res = await fetch(url, { headers });
				const json = await res.json();
				results[key] = json.data || [];
			} catch {
				results[key] = [];
			}
		}
		setRefs(results);
	}, []);

	useEffect(() => {
		fetchRefs();
	}, [fetchRefs]);

	useEffect(() => {
		fetchPegawai();
	}, [fetchPegawai]);

	const handleEdit = async (p) => {
		try {
			const token = getClientToken();
			const headers = {};
			if (token) headers["Authorization"] = `Bearer ${token}`;
			const res = await fetch(`/api/pegawai-manajemen/${p.id}`, { headers });
			const result = await res.json();
			if (res.ok) {
				setSelectedPegawai(result.data);
				setShowForm(true);
			} else {
				toast.error(result.message);
			}
		} catch (err) {
			toast.error("Gagal mengambil data pegawai");
		}
	};


	const handleEvaluasiClick = (p) => {
		// Use setTimeout to prevent conflict with DropdownMenu focus management
		setTimeout(() => {
			setSelectedPegawai(p);
			setShowEvaluasiForm(true);
		}, 100);
	};

	const handlePencapaianClick = (p) => {
		// Use setTimeout to prevent conflict with DropdownMenu focus management
		setTimeout(() => {
			setSelectedPegawai(p);
			setShowPencapaianForm(true);
		}, 100);
	};

	const handleDebugClick = (p) => {
		setTimeout(() => {
			setSelectedPegawai(p);
			setShowDebugDialog(true);
		}, 100);
	};

	return (
		<div className="space-y-6">
			{/* KPI Cards Section */}
			<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
				{/* Card 1: Total Pegawai Aktif */}
				<Card
					onClick={() => {
						setJenisPegawai("all");
						setSttsAktif("AKTIF");
						setPage(1);
					}}
					className={`bg-white shadow-sm relative overflow-hidden transition-all duration-200 hover:shadow-md cursor-pointer ${
						jenisPegawai === "all" && sttsAktif === "AKTIF"
							? "border-emerald-500 ring-2 ring-emerald-500/20"
							: "border-slate-200/80"
					}`}
				>
					<div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-xl pointer-events-none -mr-4 -mt-4"></div>
					<CardContent className="p-5 flex items-center justify-between">
						<div className="space-y-1">
							<p className="text-xs font-bold text-slate-400 uppercase tracking-wider block font-figtree">Pegawai Aktif</p>
							<h3 className="text-3xl font-extrabold text-slate-800 tracking-tight font-figtree">{stats.total_aktif}</h3>
							<p className="text-[10px] text-slate-500 font-semibold mt-0.5">Total seluruh status aktif</p>
						</div>
						<div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-500">
							<Users className="w-6 h-6" />
						</div>
					</CardContent>
				</Card>

				{/* Card 2: Pegawai POLRI */}
				<Card
					onClick={() => {
						setJenisPegawai((prev) => (prev === "POLRI" ? "all" : "POLRI"));
						setPage(1);
					}}
					className={`bg-white shadow-sm relative overflow-hidden transition-all duration-200 hover:shadow-md cursor-pointer ${
						jenisPegawai === "POLRI"
							? "border-[#0093dd] ring-2 ring-[#0093dd]/20"
							: "border-slate-200/80"
					}`}
				>
					<div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 rounded-full blur-xl pointer-events-none -mr-4 -mt-4"></div>
					<CardContent className="p-5 flex items-center justify-between">
						<div className="space-y-1">
							<p className="text-xs font-bold text-slate-400 uppercase tracking-wider block font-figtree">Pegawai POLRI</p>
							<h3 className="text-3xl font-extrabold text-slate-800 tracking-tight font-figtree">{stats.polri}</h3>
							<p className="text-[10px] text-slate-500 font-semibold mt-0.5">Anggota Polri aktif (POL)</p>
						</div>
						<div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0093dd]">
							<Briefcase className="w-6 h-6" />
						</div>
					</CardContent>
				</Card>

				{/* Card 3: Pegawai PNS */}
				<Card
					onClick={() => {
						setJenisPegawai((prev) => (prev === "PNS" ? "all" : "PNS"));
						setPage(1);
					}}
					className={`bg-white shadow-sm relative overflow-hidden transition-all duration-200 hover:shadow-md cursor-pointer ${
						jenisPegawai === "PNS"
							? "border-amber-500 ring-2 ring-amber-500/20"
							: "border-slate-200/80"
					}`}
				>
					<div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full blur-xl pointer-events-none -mr-4 -mt-4"></div>
					<CardContent className="p-5 flex items-center justify-between">
						<div className="space-y-1">
							<p className="text-xs font-bold text-slate-400 uppercase tracking-wider block font-figtree">Pegawai PNS</p>
							<h3 className="text-3xl font-extrabold text-slate-800 tracking-tight font-figtree">{stats.pns}</h3>
							<p className="text-[10px] text-slate-500 font-semibold mt-0.5">Pegawai Negeri Sipil aktif</p>
						</div>
						<div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-500">
							<Award className="w-6 h-6" />
						</div>
					</CardContent>
				</Card>

				{/* Card 4: Pegawai Non-PNS/Polri */}
				<Card
					onClick={() => {
						setJenisPegawai((prev) =>
							prev === "NON_PNS_POLRI" ? "all" : "NON_PNS_POLRI",
						);
						setPage(1);
					}}
					className={`bg-white shadow-sm relative overflow-hidden transition-all duration-200 hover:shadow-md cursor-pointer ${
						jenisPegawai === "NON_PNS_POLRI"
							? "border-purple-500 ring-2 ring-purple-500/20"
							: "border-slate-200/80"
					}`}
				>
					<div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/5 rounded-full blur-xl pointer-events-none -mr-4 -mt-4"></div>
					<CardContent className="p-5 flex items-center justify-between">
						<div className="space-y-1">
							<p className="text-xs font-bold text-slate-400 uppercase tracking-wider block font-figtree">Non-PNS & POLRI</p>
							<h3 className="text-3xl font-extrabold text-slate-800 tracking-tight font-figtree">{stats.non_pns_polri}</h3>
							<p className="text-[10px] text-slate-500 font-semibold mt-0.5">Pegawai aktif selain PNS/Polri</p>
						</div>
						<div className="w-12 h-12 rounded-2xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-500">
							<SlidersHorizontal className="w-6 h-6" />
						</div>
					</CardContent>
				</Card>
			</div>

			<Card>
			<CardHeader className="space-y-4 px-4 sm:px-6">
				<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
					<CardTitle className="flex items-center gap-2 text-xl font-bold">
						<Users className="w-5 h-5 text-[#0093dd]" />
						Data Pegawai
					</CardTitle>
					<div className="flex items-center gap-2">
						<Button
							variant="outline"
							onClick={() => setShowRumusDialog(true)}
							className="flex-1 sm:flex-none h-10 bg-blue-50/50 hover:bg-blue-50 text-[#0093dd] border-blue-100"
							size="sm"
						>
							<Info className="w-4 h-4 mr-2" />
							<span className="xs:inline">Rumus</span>
						</Button>
						<Button
							onClick={() => {
								setSelectedPegawai(null);
								setShowForm(true);
							}}
							className="flex-1 sm:flex-none h-10 bg-[#0093dd] hover:bg-[#007bbd] text-white shadow-sm"
							size="sm"
						>
							<Plus className="w-4 h-4 mr-2" />
							Tambah
						</Button>
					</div>
				</div>
				<div className="flex flex-col lg:flex-row gap-3">
					<div className="relative flex-1">
						<Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
						<Input
							placeholder="Cari nama atau NIK..."
							value={search}
							onChange={(e) => {
								setSearch(e.target.value);
								setPage(1);
							}}
							className="pl-9 h-10 bg-slate-50/50 border-slate-200 focus:bg-white transition-all"
						/>
					</div>
					<div className="flex flex-col sm:flex-row gap-3">
						<Select
							value={jenisPegawai}
							onValueChange={(v) => {
								setJenisPegawai(v);
								setPage(1);
							}}
						>
							<SelectTrigger className="w-full sm:w-[180px] h-10 bg-slate-50/50 border-slate-200">
								<SelectValue placeholder="Jenis Pegawai" />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="all">Semua Jenis</SelectItem>
								<SelectItem value="POLRI">Pegawai POLRI</SelectItem>
								<SelectItem value="PNS">Pegawai PNS</SelectItem>
								<SelectItem value="NON_PNS_POLRI">Non-PNS & POLRI</SelectItem>
							</SelectContent>
						</Select>
						<Select
							value={departemen}
							onValueChange={(v) => {
								setDepartemen(v);
								setPage(1);
							}}
						>
							<SelectTrigger className="w-full sm:w-[180px] h-10 bg-slate-50/50 border-slate-200">
								<SelectValue placeholder="Departemen" />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="all">Semua Departemen</SelectItem>
								{refs.departemen.map((d) => (
									<SelectItem key={d.dep_id} value={d.dep_id}>
										{d.nama}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
						<Select
							value={sttsAktif}
							onValueChange={(v) => {
								setSttsAktif(v);
								setPage(1);
							}}
						>
							<SelectTrigger className="w-full sm:w-[150px] h-10 bg-slate-50/50 border-slate-200">
								<SelectValue placeholder="Status" />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="all">Semua Status</SelectItem>
								<SelectItem value="AKTIF">Aktif</SelectItem>
								<SelectItem value="CUTI">Cuti</SelectItem>
								<SelectItem value="KELUAR">Keluar</SelectItem>
								<SelectItem value="TENAGA LUAR">Tenaga Luar</SelectItem>
								<SelectItem value="MITRA">Mitra</SelectItem>
							</SelectContent>
						</Select>
					</div>
				</div>
			</CardHeader>
			<CardContent>
				{loading ? (
					<div className="flex justify-center py-12">
						<Loader2 className="w-8 h-8 animate-spin text-gray-400" />
					</div>
				) : data.length === 0 ? (
					<div className="text-center py-12 text-gray-500">
						<Users className="w-12 h-12 mx-auto mb-3 text-gray-300" />
						<p>Tidak ada data pegawai</p>
						<Button
							variant="outline"
							className="mt-3"
							onClick={() => {
								setSelectedPegawai(null);
								setShowForm(true);
							}}
						>
							<Plus className="w-4 h-4 mr-2" />
							Tambah Pegawai
						</Button>
					</div>
				) : (
					<>
						{/* Desktop View - Table */}
						<div className="hidden md:block rounded-md border overflow-x-auto">
							<Table>
								<TableHeader>
									<TableRow>
										<TableHead>NIK</TableHead>
										<TableHead>Nama</TableHead>
										<TableHead>Jabatan</TableHead>
										<TableHead>Pangkat</TableHead>
										<TableHead>Departemen</TableHead>
										{/* <TableHead className="text-center">Total Index</TableHead> */}
										{/* <TableHead className="text-center group relative">
											<div
												className="flex items-center justify-center gap-1 cursor-help"
												onClick={() => setShowRumusDialog(true)}
											>
												Persentase
												<Info className="w-3.5 h-3.5 text-blue-500 hover:text-blue-700" />
											</div>
										</TableHead> */}
										<TableHead>Status Kerja</TableHead>
										<TableHead>Mulai Kontrak</TableHead>
										<TableHead>Status</TableHead>
										<TableHead className="text-right">Aksi</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{data.map((p) => (
										<TableRow key={p.id}>
											<TableCell className="font-mono text-sm">
												{p.nik}
											</TableCell>
											<TableCell className="font-medium">{p.nama}</TableCell>
											<TableCell>{p.jbtn || "-"}</TableCell>
											<TableCell>{p.nama_pangkat && p.nama_pangkat !== '-' ? p.nama_pangkat : '-'}</TableCell>
											<TableCell>
												{p.nama_departemen || p.departemen || "-"}
											</TableCell>
											{/* <TableCell className="text-center font-medium">
												{p.total_index_remunerasi ?? "-"}
											</TableCell> */}
											{/* <TableCell className="text-center font-medium">
												{p.remunerasi_percentage
													? `${p.remunerasi_percentage}%`
													: "-"}
											</TableCell> */}
											<TableCell>
												{p.nama_stts_kerja || p.stts_kerja || "-"}
											</TableCell>
											<TableCell className="whitespace-nowrap text-slate-600 text-sm">
												{formatDateIndo(p.mulai_kontrak)}
											</TableCell>
											<TableCell>
												<Badge
													variant={
														p.stts_aktif === "AKTIF" ? "default" : "secondary"
													}
												>
													{p.stts_aktif}
												</Badge>
											</TableCell>
											<TableCell className="text-right">
												<DropdownMenu>
													<DropdownMenuTrigger asChild>
														<Button variant="ghost" className="h-8 w-8 p-0">
															<span className="sr-only">Open menu</span>
															<MoreHorizontal className="h-4 w-4" />
														</Button>
													</DropdownMenuTrigger>
													<DropdownMenuContent align="end">
														<DropdownMenuLabel>Aksi</DropdownMenuLabel>
														<DropdownMenuItem onClick={() => handleEdit(p)}>
															<Pencil className="mr-2 h-4 w-4" />
															Edit Pegawai
														</DropdownMenuItem>
														<DropdownMenuItem
															onClick={() => handleEvaluasiClick(p)}
														>
															<BarChart3 className="mr-2 h-4 w-4" />
															Input Evaluasi
														</DropdownMenuItem>
														<DropdownMenuItem
															onClick={() => handlePencapaianClick(p)}
														>
															<Zap className="mr-2 h-4 w-4" />
															Input Pencapaian
														</DropdownMenuItem>
														{process.env.NEXT_PUBLIC_DEBUG_MODE === "true" && (
															<DropdownMenuItem
																onClick={() => handleDebugClick(p)}
															>
																<Bug className="mr-2 h-4 w-4" />
																Debug Persentase
															</DropdownMenuItem>
														)}
													</DropdownMenuContent>
												</DropdownMenu>
											</TableCell>
										</TableRow>
									))}
								</TableBody>
							</Table>
						</div>

						{/* Mobile View - Cards */}
						<div className="grid grid-cols-1 gap-4 md:hidden">
							{data.map((p) => (
								<div
									key={p.id}
									className="p-4 border rounded-lg bg-white shadow-sm flex flex-col gap-3 hover:shadow-md transition-shadow"
								>
									<div className="flex justify-between items-start">
										<div>
											<div className="font-medium text-base">{p.nama}</div>
											<div className="text-xs text-gray-500 font-mono mt-0.5">
												{p.nik}
											</div>
										</div>
										<Badge
											variant={
												p.stts_aktif === "AKTIF" ? "default" : "secondary"
											}
											className="shrink-0"
										>
											{p.stts_aktif}
										</Badge>
									</div>

									<div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm border-t border-b py-3">
										<div className="col-span-2 sm:col-span-1">
											<div className="text-xs text-gray-500 mb-0.5">
												Jabatan
											</div>
											<div className="font-medium">{p.jbtn || "-"}</div>
										</div>
										<div className="col-span-2 sm:col-span-1">
											<div className="text-xs text-gray-500 mb-0.5">
												Pangkat
											</div>
											<div className="font-medium">{p.nama_pangkat && p.nama_pangkat !== '-' ? p.nama_pangkat : '-'}</div>
										</div>
										<div className="col-span-2 sm:col-span-1">
											<div className="text-xs text-gray-500 mb-0.5">
												Departemen
											</div>
											<div className="font-medium">
												{p.nama_departemen || p.departemen || "-"}
											</div>
										</div>
										<div className="col-span-2 sm:col-span-1">
											<div className="text-xs text-gray-500 mb-0.5">
												Total Index
											</div>
											<div className="font-medium">
												{p.total_index_remunerasi ?? "-"}
											</div>
										</div>
										<div className="col-span-2 sm:col-span-1">
											<div className="text-xs text-gray-500 mb-0.5">
												Status Kerja
											</div>
											<div className="font-medium">
												{p.nama_stts_kerja || p.stts_kerja || "-"}
											</div>
										</div>
										<div className="col-span-2 sm:col-span-1">
											<div className="text-xs text-gray-500 mb-0.5">
												Mulai Kontrak
											</div>
											<div className="font-medium">
												{formatDateIndo(p.mulai_kontrak)}
											</div>
										</div>
									</div>

									<div className="flex flex-wrap items-center gap-2 pt-1">
										<Button
											variant="outline"
											size="sm"
											className="flex-1 h-9 text-xs border-slate-200 hover:bg-slate-50"
											onClick={() => handleEdit(p)}
										>
											<Pencil className="w-3.5 h-3.5 mr-1.5 text-[#0093dd]" />
											Edit
										</Button>
										<Button
											variant="outline"
											size="sm"
											className="flex-1 h-9 text-xs border-slate-200 hover:bg-slate-50"
											onClick={() => handleEvaluasiClick(p)}
										>
											<BarChart3 className="w-3.5 h-3.5 mr-1.5 text-amber-500" />
											Evaluasi
										</Button>
										<Button
											variant="outline"
											size="sm"
											className="flex-1 h-9 text-xs border-slate-200 hover:bg-slate-50"
											onClick={() => handlePencapaianClick(p)}
										>
											<Zap className="w-3.5 h-3.5 mr-1.5 text-emerald-500" />
											Capaian
										</Button>
										<DropdownMenu>
											<DropdownMenuTrigger asChild>
												<Button
													variant="ghost"
													size="sm"
													className="h-9 w-9 p-0 hover:bg-slate-100 border border-transparent"
												>
													<MoreHorizontal className="h-4 w-4 text-slate-400" />
												</Button>
											</DropdownMenuTrigger>
											<DropdownMenuContent align="end" className="w-48">
												<DropdownMenuLabel className="text-xs text-slate-500 uppercase tracking-wider">Lainnya</DropdownMenuLabel>
												{process.env.NEXT_PUBLIC_DEBUG_MODE === "true" && (
													<DropdownMenuItem onClick={() => handleDebugClick(p)}>
														<Bug className="mr-2 h-4 w-4" />
														Debug Persentase
													</DropdownMenuItem>
												)}
											</DropdownMenuContent>
										</DropdownMenu>
									</div>
								</div>
							))}
						</div>
						{pagination.totalPages > 1 && (
							<div className="flex items-center justify-between mt-4">
								<p className="text-sm text-gray-600">
									Menampilkan {(page - 1) * 20 + 1} -{" "}
									{Math.min(page * 20, pagination.total)} dari{" "}
									{pagination.total} data
								</p>
								<div className="flex gap-2">
									<Button
										variant="outline"
										size="sm"
										disabled={page <= 1}
										onClick={() => setPage((p) => Math.max(1, p - 1))}
									>
										<ChevronLeft className="w-4 h-4" />
									</Button>
									<Button
										variant="outline"
										size="sm"
										disabled={page >= pagination.totalPages}
										onClick={() =>
											setPage((p) => Math.min(pagination.totalPages, p + 1))
										}
									>
										<ChevronRight className="w-4 h-4" />
									</Button>
								</div>
							</div>
						)}
					</>
				)}
			</CardContent>

			<PegawaiFormDialog
				open={showForm}
				onOpenChange={setShowForm}
				pegawai={selectedPegawai}
				onSuccess={fetchPegawai}
				departemenList={refs.departemen}
				pendidikanList={refs.pendidikan}
				bidangList={refs.bidang}
				sttsWpList={refs.sttsWp}
				sttsKerjaList={refs.sttsKerja}
				bankList={refs.bank}
				jnjJabatanList={refs.jnjJabatan}
				kelompokJabatanList={refs.kelompokJabatan}
				resikoKerjaList={refs.resikoKerja}
				emergencyIndexList={refs.emergencyIndex}
			/>

			<EvaluasiFormDialog
				open={showEvaluasiForm}
				onOpenChange={setShowEvaluasiForm}
				pegawai={selectedPegawai}
				onSuccess={() => {
					fetchPegawai();
					toast.success("Evaluasi berhasil disimpan");
				}}
			/>

			<PencapaianFormDialog
				open={showPencapaianForm}
				onOpenChange={setShowPencapaianForm}
				pegawai={selectedPegawai}
				onSuccess={() => {
					fetchPegawai();
					toast.success("Pencapaian berhasil disimpan");
				}}
			/>


			<RumusRemunerasiDialog
				open={showRumusDialog}
				onOpenChange={setShowRumusDialog}
			/>

			{process.env.NEXT_PUBLIC_DEBUG_MODE === "true" && (
				<DebugPersentaseDialog
					open={showDebugDialog}
					onOpenChange={setShowDebugDialog}
					pegawai={selectedPegawai}
				/>
			)}
		</Card>
		</div>
	);
}
