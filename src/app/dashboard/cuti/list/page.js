"use client";

import { useState, useEffect, useRef } from "react";
import useLatestCallback from "@/hooks/useLatestCallback";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
	FileText,
	X,
	ChevronLeft,
	ChevronRight,
	CalendarDays,
	Trash2,
} from "lucide-react";
import { format, parseISO, isValid } from "date-fns";
import { id } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { DatePicker } from "@/components/DatePicker";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

const tableHeadClass =
	"h-11 px-3 font-figtree text-xs font-semibold uppercase tracking-wide text-slate-500";

const formatDateSafe = (dateString, formatStr = "dd MMM yyyy") => {
	if (!dateString) return "-";
	try {
		let date =
			typeof dateString === "string"
				? parseISO(dateString)
				: new Date(dateString);

		if (
			!isValid(date) &&
			typeof dateString === "string" &&
			dateString.includes(" ")
		) {
			date = parseISO(dateString.replace(" ", "T"));
		}

		if (!isValid(date)) {
			date = new Date(dateString);
		}

		if (!isValid(date)) return "-";
		return format(date, formatStr, { locale: id });
	} catch (error) {
		console.error("Date formatting error:", error);
		return "-";
	}
};

const getStatusBadge = (status) => {
	switch (status) {
		case "Proses Pengajuan":
			return (
				<Badge
					variant="outline"
					className="border border-amber-200 bg-amber-50 text-amber-700"
				>
					{status}
				</Badge>
			);
		case "Disetujui":
			return (
				<Badge
					variant="outline"
					className="border border-green-200 bg-green-50 text-green-700"
				>
					{status}
				</Badge>
			);
		case "Ditolak":
			return (
				<Badge
					variant="outline"
					className="border border-red-200 bg-red-50 text-red-700"
				>
					{status}
				</Badge>
			);
		default:
			return (
				<Badge
					variant="outline"
					className="border border-slate-200 bg-slate-100 text-slate-700"
				>
					{status}
				</Badge>
			);
	}
};

const Pagination = ({ currentPage, totalPages, onPageChange }) => {
	const pages = [];
	let startPage = Math.max(1, currentPage - 2);
	let endPage = Math.min(totalPages, currentPage + 2);

	if (endPage - startPage < 4) {
		if (startPage === 1) {
			endPage = Math.min(5, totalPages);
		} else {
			startPage = Math.max(1, endPage - 4);
		}
	}

	for (let i = startPage; i <= endPage; i++) {
		pages.push(i);
	}

	return (
		<nav
			aria-label="Navigasi halaman cuti"
			className="hidden items-center justify-between px-2 py-4 min-[780px]:flex"
		>
			<div className="flex items-center gap-2">
				<Button
					variant="outline"
					size="icon"
					className="size-10 rounded-lg border-slate-200 text-slate-700 focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
					onClick={() => onPageChange(currentPage - 1)}
					disabled={currentPage === 1}
					aria-label="Halaman sebelumnya"
				>
					<ChevronLeft className="size-4" aria-hidden="true" />
				</Button>

				{startPage > 1 && (
					<>
						<Button
							variant={currentPage === 1 ? "default" : "outline"}
							size="icon"
							className={`size-10 rounded-lg tabular-nums focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 ${
								currentPage === 1
									? "bg-sky-600 text-white hover:bg-sky-700"
									: "border-slate-200 text-slate-700"
							}`}
							onClick={() => onPageChange(1)}
							aria-label="Halaman 1"
						>
							1
						</Button>
						{startPage > 2 && <span className="px-2 text-slate-500">...</span>}
					</>
				)}

				{pages.map((page) => (
					<Button
						key={page}
						variant={currentPage === page ? "default" : "outline"}
						size="icon"
						className={`size-10 rounded-lg tabular-nums focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 ${
							currentPage === page
								? "bg-sky-600 text-white hover:bg-sky-700"
								: "border-slate-200 text-slate-700"
						}`}
						onClick={() => onPageChange(page)}
						aria-label={`Halaman ${page}`}
						aria-current={currentPage === page ? "page" : undefined}
					>
						{page}
					</Button>
				))}

				{endPage < totalPages && (
					<>
						{endPage < totalPages - 1 && (
							<span className="px-2 text-slate-500">...</span>
						)}
						<Button
							variant={currentPage === totalPages ? "default" : "outline"}
							size="icon"
							className={`size-10 rounded-lg tabular-nums focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 ${
								currentPage === totalPages
									? "bg-sky-600 text-white hover:bg-sky-700"
									: "border-slate-200 text-slate-700"
							}`}
							onClick={() => onPageChange(totalPages)}
							aria-label={`Halaman ${totalPages}`}
						>
							{totalPages}
						</Button>
					</>
				)}

				<Button
					variant="outline"
					size="icon"
					className="size-10 rounded-lg border-slate-200 text-slate-700 focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
					onClick={() => onPageChange(currentPage + 1)}
					disabled={currentPage === totalPages}
					aria-label="Halaman berikutnya"
				>
					<ChevronRight className="size-4" aria-hidden="true" />
				</Button>
			</div>
		</nav>
	);
};

const MobilePagination = ({ currentPage, totalPages, onPageChange }) => (
	<nav
		aria-label="Navigasi halaman cuti"
		className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-2 shadow-sm min-[780px]:hidden"
	>
		<Button
			variant="ghost"
			size="icon"
			className="min-h-11 min-w-11 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
			onClick={() => onPageChange(currentPage - 1)}
			disabled={currentPage === 1}
			aria-label="Halaman sebelumnya"
		>
			<ChevronLeft className="size-5" aria-hidden="true" />
		</Button>
		<span className="text-sm font-medium text-slate-600 tabular-nums">
			Halaman {currentPage} dari {totalPages}
		</span>
		<Button
			variant="ghost"
			size="icon"
			className="min-h-11 min-w-11 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
			onClick={() => onPageChange(currentPage + 1)}
			disabled={currentPage === totalPages}
			aria-label="Halaman berikutnya"
		>
			<ChevronRight className="size-5" aria-hidden="true" />
		</Button>
	</nav>
);

const MobileCutiRow = ({ item, onOpen }) => (
	<button
		type="button"
		onClick={(event) => onOpen(item, event.currentTarget)}
		aria-label={`Buka detail pengajuan ${item.no_pengajuan}`}
		className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-600"
	>
		<div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
			<CalendarDays className="size-5" aria-hidden="true" />
		</div>
		<div className="min-w-0 flex-1">
			<p className="truncate font-semibold text-slate-900 tabular-nums">
				{item.no_pengajuan}
			</p>
			<p className="mt-0.5 text-[13px] text-slate-600 tabular-nums">
				{formatDateSafe(item.tanggal_awal)} – {formatDateSafe(item.tanggal_akhir)}
				<span className="ml-2">{item.jumlah} hari</span>
			</p>
		</div>
		<div className="shrink-0">{getStatusBadge(item.status)}</div>
		<ChevronRight className="size-5 shrink-0 text-slate-400" aria-hidden="true" />
	</button>
);

const MobileHistorySkeleton = () => (
	<div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
		{Array.from({ length: 3 }, (_, index) => (
			<div
				key={index}
				className="flex min-h-16 items-center gap-3 px-4 py-3 [&:not(:last-child)]:border-b [&:not(:last-child)]:border-slate-100"
			>
				<Skeleton className="size-10 shrink-0 rounded-xl" />
				<div className="min-w-0 flex-1 space-y-2">
					<Skeleton className="h-4 w-32" />
					<Skeleton className="h-3 w-48 max-w-full" />
				</div>
				<Skeleton className="h-6 w-16 rounded-full" />
				<Skeleton className="size-5 rounded-full" />
			</div>
		))}
	</div>
);

const MobileCutiDetailSheet = ({
	item,
	open,
	onOpenChange,
	onDelete,
	onCloseAutoFocus,
}) => {
	if (!item) return null;

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				className="!top-auto !right-0 !bottom-0 !left-0 !max-h-[85dvh] !w-full !max-w-none !translate-x-0 !translate-y-0 overflow-y-auto rounded-t-2xl rounded-b-none border-0 bg-white px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 min-[780px]:hidden [&>button]:!top-2 [&>button]:!right-2 [&>button]:!size-11 [&>button]:!p-0"
				onCloseAutoFocus={onCloseAutoFocus}
			>
				<div
					className="mx-auto h-1.5 w-10 rounded-full bg-slate-300"
					aria-hidden="true"
				/>
				<DialogHeader className="gap-1 text-left">
					<DialogTitle className="font-figtree text-xl text-slate-900">
						Detail pengajuan cuti
					</DialogTitle>
					<DialogDescription className="text-slate-600">
						Informasi lengkap pengajuan {item.no_pengajuan}.
					</DialogDescription>
				</DialogHeader>

				<div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
					<div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
						<div>
							<p className="text-xs font-medium text-slate-500">
								No. Pengajuan
							</p>
							<p className="font-semibold text-slate-900 tabular-nums">
								{item.no_pengajuan}
							</p>
						</div>
						{getStatusBadge(item.status)}
					</div>
					<dl className="divide-y divide-slate-100 px-4">
						<div className="py-3">
							<dt className="text-xs font-medium text-slate-500">
								Tanggal pengajuan
							</dt>
							<dd className="mt-1 text-sm text-slate-900 tabular-nums">
								{formatDateSafe(item.tanggal)}
							</dd>
						</div>
						<div className="py-3">
							<dt className="text-xs font-medium text-slate-500">
								Periode cuti
							</dt>
							<dd className="mt-1 text-sm text-slate-900 tabular-nums">
								{formatDateSafe(item.tanggal_awal)} –{" "}
								{formatDateSafe(item.tanggal_akhir)}
							</dd>
						</div>
						<div className="py-3">
							<dt className="text-xs font-medium text-slate-500">Durasi</dt>
							<dd className="mt-1 text-sm text-slate-900 tabular-nums">
								{item.jumlah} hari
							</dd>
						</div>
						<div className="py-3">
							<dt className="text-xs font-medium text-slate-500">Jenis cuti</dt>
							<dd className="mt-1 text-sm text-slate-900">
								{item.urgensi || "-"}
							</dd>
						</div>
						<div className="py-3">
							<dt className="text-xs font-medium text-slate-500">
								Kepentingan
							</dt>
							<dd className="mt-1 whitespace-pre-wrap text-sm text-slate-900">
								{item.kepentingan || "-"}
							</dd>
						</div>
						<div className="py-3">
							<dt className="text-xs font-medium text-slate-500">
								Alamat selama cuti
							</dt>
							<dd className="mt-1 whitespace-pre-wrap text-sm text-slate-900">
								{item.alamat || "-"}
							</dd>
						</div>
						<div className="py-3">
							<dt className="text-xs font-medium text-slate-500">
								Penanggung jawab
							</dt>
							<dd className="mt-1 text-sm text-slate-900">
								{item.nama_pj || item.nik_pj || "-"}
							</dd>
						</div>
					</dl>
				</div>

				<DialogFooter className="gap-2 sm:flex-col sm:justify-stretch">
					{item.status !== "Disetujui" && (
						<Button
							variant="outline"
							className="min-h-11 border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800 focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
							onClick={() => onDelete(item.no_pengajuan)}
						>
							<Trash2 className="mr-2 size-4" aria-hidden="true" />
							Hapus pengajuan
						</Button>
					)}
					<DialogClose asChild>
						<Button
							variant="outline"
							className="min-h-11 focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
						>
							Tutup
						</Button>
					</DialogClose>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};

export default function CutiList() {
	const [cuti, setCuti] = useState([]);
	const [loading, setLoading] = useState(true);
	const [filterDate, setFilterDate] = useState({
		start: undefined,
		end: undefined,
	});
	const [pagination, setPagination] = useState({
		currentPage: 1,
		totalPages: 1,
		total: 0,
		perPage: 10,
	});
	const [deleteDialog, setDeleteDialog] = useState({
		isOpen: false,
		noPengajuan: null,
	});
	const [selectedCuti, setSelectedCuti] = useState(null);
	const selectedCutiTriggerRef = useRef(null);
	const mobileHistoryRef = useRef(null);
	const deleteOpenedFromSheetRef = useRef(false);
	const deleteConfirmedRef = useRef(false);

	useEffect(() => {
		if (!selectedCuti) return;

		const mediaQuery = window.matchMedia("(min-width: 780px)");
		const closeOnDesktop = (event) => {
			if (!event.matches) return;
			selectedCutiTriggerRef.current = null;
			deleteOpenedFromSheetRef.current = false;
			deleteConfirmedRef.current = false;
			setSelectedCuti(null);
		};

		closeOnDesktop(mediaQuery);
		mediaQuery.addEventListener("change", closeOnDesktop);
		return () => mediaQuery.removeEventListener("change", closeOnDesktop);
	}, [selectedCuti]);

	const fetchCuti = async (filters = {}, page = 1) => {
		try {
			setLoading(true);
			const url = new URL("/api/cuti", window.location.origin);
			if (filters.start) {
				url.searchParams.append(
					"start_date",
					format(filters.start, "yyyy-MM-dd")
				);
			}
			if (filters.end) {
				url.searchParams.append("end_date", format(filters.end, "yyyy-MM-dd"));
			}
			url.searchParams.append("page", page.toString());
			url.searchParams.append("limit", pagination.perPage.toString());

			const response = await fetch(url);
			const data = await response.json();
			if (data.status === "success") {
				setCuti(data.data);
				setPagination({
					currentPage: data.meta.currentPage,
					totalPages: data.meta.totalPages,
					total: data.meta.total,
					perPage: data.meta.perPage,
				});
			}
		} catch (error) {
			console.error("Error fetching cuti:", error);
		} finally {
			setLoading(false);
		}
	};

	const onMount = useLatestCallback(() => {
		fetchCuti();
	});

	useEffect(() => {
		onMount();
	}, [onMount]);

	// Hanya fetch ulang saat filterDate berubah; fetchCuti membaca state lain yang tidak boleh memicu fetch
	const onFilterDateChange = useLatestCallback(() => {
		fetchCuti(filterDate, 1);
	});

	useEffect(() => {
		onFilterDateChange();
	}, [filterDate, onFilterDateChange]);

	const handlePageChange = (page) => {
		fetchCuti(filterDate, page);
	};

	const handleDateChange = (value, type) => {
		setFilterDate((prev) => ({
			...prev,
			[type]: value,
		}));
	};

	const clearFilters = () => {
		setFilterDate({
			start: undefined,
			end: undefined,
		});
	};

	const handleDelete = async () => {
		if (deleteOpenedFromSheetRef.current) {
			deleteConfirmedRef.current = true;
		}

		try {
			const response = await fetch(
				`/api/cuti?no_pengajuan=${deleteDialog.noPengajuan}`,
				{
					method: "DELETE",
				}
			);

			const data = await response.json();

			if (data.status === "success") {
				toast.success("Pengajuan cuti berhasil dihapus");
				fetchCuti(filterDate, pagination.currentPage);
			} else {
				toast.error(data.message || "Gagal menghapus pengajuan cuti");
			}
		} catch (error) {
			console.error("Error deleting cuti:", error);
			toast.error("Gagal menghapus pengajuan cuti");
		} finally {
			setDeleteDialog({ isOpen: false, noPengajuan: null });
		}
	};

	const showDeleteDialog = (noPengajuan, openedFromSheet = false) => {
		deleteOpenedFromSheetRef.current = openedFromSheet;
		deleteConfirmedRef.current = false;
		setDeleteDialog({
			isOpen: true,
			noPengajuan,
		});
	};

	const handleSheetDelete = (noPengajuan) => {
		setSelectedCuti(null);
		showDeleteDialog(noPengajuan, true);
	};

	const handleMobileCutiOpen = (item, trigger) => {
		selectedCutiTriggerRef.current = trigger;
		setSelectedCuti(item);
	};

	const restoreMobileHistoryFocus = (preferOpener) => {
		const opener = selectedCutiTriggerRef.current;
		const target =
			preferOpener && opener?.isConnected ? opener : mobileHistoryRef.current;
		target?.focus();
		selectedCutiTriggerRef.current = null;
	};

	const handleDeleteDialogCloseAutoFocus = (event) => {
		if (!deleteOpenedFromSheetRef.current) return;

		event.preventDefault();
		restoreMobileHistoryFocus(!deleteConfirmedRef.current);
		deleteOpenedFromSheetRef.current = false;
		deleteConfirmedRef.current = false;
	};

	const hasActiveFilter = Boolean(filterDate.start || filterDate.end);

	return (
		<div>
			{/* Filter bar, satu markup untuk semua lebar layar */}
			<section
				aria-label="Filter riwayat cuti"
				className="mb-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
			>
				<div className="grid gap-3 sm:grid-cols-2 min-[780px]:grid-cols-[minmax(0,15rem)_minmax(0,15rem)_1fr] min-[780px]:items-end">
					<div className="space-y-2">
						<label className="block font-figtree text-xs font-semibold tracking-wide text-slate-700">
							Tanggal Awal
						</label>
						<DatePicker
							value={filterDate.start}
							onChange={(value) => handleDateChange(value, "start")}
							placeholder="Pilih tanggal awal"
							className="h-11 min-[780px]:h-10"
						/>
					</div>
					<div className="space-y-2">
						<label className="block font-figtree text-xs font-semibold tracking-wide text-slate-700">
							Tanggal Akhir
						</label>
						<DatePicker
							value={filterDate.end}
							onChange={(value) => handleDateChange(value, "end")}
							placeholder="Pilih tanggal akhir"
							minDate={filterDate.start}
							className="h-11 min-[780px]:h-10"
						/>
					</div>
					<div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2 min-[780px]:col-span-1 min-[780px]:justify-end">
						<p className="text-sm text-slate-600 tabular-nums">
							Total{" "}
							<span className="font-semibold text-slate-900">
								{pagination.total}
							</span>{" "}
							cuti
						</p>
						{hasActiveFilter && (
							<Button
								type="button"
								variant="outline"
								onClick={clearFilters}
								className="min-h-11 rounded-lg border-slate-300 px-4 text-slate-700 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 min-[780px]:min-h-10"
							>
								<X className="size-4" aria-hidden="true" />
								Reset
							</Button>
						)}
					</div>
				</div>
			</section>

			{/* Mobile View */}
			<div
				ref={mobileHistoryRef}
				tabIndex={-1}
				role="region"
				aria-label="Riwayat pengajuan cuti"
				className="min-[780px]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
			>
				{loading ? (
					<MobileHistorySkeleton />
				) : cuti.length === 0 ? (
					<div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
						<div className="mb-3 flex size-12 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
							<FileText className="size-6" aria-hidden="true" />
						</div>
						<p className="font-figtree font-semibold text-slate-900">
							{hasActiveFilter
								? "Tidak ada pengajuan cuti ditemukan"
								: "Belum ada pengajuan cuti"}
						</p>
						<p className="mt-1 text-sm text-slate-600">
							{hasActiveFilter
								? "Ubah rentang tanggal atau tekan Reset untuk melihat semua riwayat."
								: "Ajukan cuti lewat tab Pengajuan untuk memulai."}
						</p>
					</div>
				) : (
					<div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
						{cuti.map((item) => (
							<div
								key={item.no_pengajuan}
								className="[&:not(:last-child)]:border-b [&:not(:last-child)]:border-slate-100"
							>
								<MobileCutiRow item={item} onOpen={handleMobileCutiOpen} />
							</div>
						))}
					</div>
				)}
			</div>

			<MobileCutiDetailSheet
				item={selectedCuti}
				open={Boolean(selectedCuti)}
				onOpenChange={(isOpen) => {
					if (!isOpen) setSelectedCuti(null);
				}}
				onDelete={handleSheetDelete}
				onCloseAutoFocus={(event) => {
					event.preventDefault();
					if (deleteOpenedFromSheetRef.current) return;
					restoreMobileHistoryFocus(true);
				}}
			/>

			{/* Desktop View */}
			<div className="hidden min-[780px]:block">
				<div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
					<Table>
						<TableHeader className="bg-slate-50">
							<TableRow className="hover:bg-transparent">
								<TableHead className={`${tableHeadClass} pl-4`}>
									Pengajuan
								</TableHead>
								<TableHead className={tableHeadClass}>Periode</TableHead>
								<TableHead className={`${tableHeadClass} w-full max-w-0`}>
									Keperluan
								</TableHead>
								<TableHead
									className={`${tableHeadClass} hidden xl:table-cell`}
								>
									Penanggung Jawab
								</TableHead>
								<TableHead className={tableHeadClass}>Status</TableHead>
								<TableHead className="w-16 pr-4">
									<span className="sr-only">Aksi</span>
								</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{loading ? (
								Array.from({ length: 5 }, (_, index) => (
									<TableRow key={index} className="hover:bg-transparent">
										<TableCell className="px-3 py-4 pl-4">
											<Skeleton className="h-4 w-24" />
											<Skeleton className="mt-2 h-3 w-20" />
										</TableCell>
										<TableCell className="px-3 py-4">
											<Skeleton className="h-4 w-36" />
											<Skeleton className="mt-2 h-3 w-10" />
										</TableCell>
										<TableCell className="max-w-0 px-3 py-4">
											<Skeleton className="h-4 w-24" />
											<Skeleton className="mt-2 h-3 w-32 max-w-full" />
										</TableCell>
										<TableCell className="hidden px-3 py-4 xl:table-cell">
											<Skeleton className="h-4 w-24" />
										</TableCell>
										<TableCell className="px-2 py-4">
											<Skeleton className="h-5 w-24 rounded-full" />
										</TableCell>
										<TableCell className="px-3 py-4 pr-4">
											<Skeleton className="size-10" />
										</TableCell>
									</TableRow>
								))
							) : cuti.length === 0 ? (
								<TableRow>
									<TableCell colSpan={6} className="py-12 text-center">
										<div className="flex flex-col items-center justify-center">
											<FileText
												className="mb-2 size-10 text-slate-300"
												aria-hidden="true"
											/>
											<p className="font-medium text-slate-700">
												{hasActiveFilter
													? "Tidak ada pengajuan cuti ditemukan"
													: "Belum ada pengajuan cuti"}
											</p>
											<p className="mt-1 text-sm text-slate-500">
												{hasActiveFilter
													? "Ubah rentang tanggal atau tekan Reset untuk melihat semua riwayat."
													: "Ajukan cuti lewat tab Pengajuan untuk memulai."}
											</p>
										</div>
									</TableCell>
								</TableRow>
							) : (
								cuti.map((item) => {
									const detailSubtitle =
										[item.kepentingan, item.alamat]
											.filter(Boolean)
											.join(" · ") || "-";

									return (
										<TableRow
											key={item.no_pengajuan}
											className="border-slate-100 hover:bg-slate-50"
										>
											<TableCell className="px-3 py-4 pl-4">
												<div
													className="truncate text-sm font-medium text-slate-900 tabular-nums"
													title={item.no_pengajuan}
												>
													{item.no_pengajuan}
												</div>
												<div className="mt-0.5 truncate text-xs text-slate-500 tabular-nums">
													Diajukan {formatDateSafe(item.tanggal)}
												</div>
											</TableCell>
											<TableCell className="overflow-hidden px-3 py-4">
												<div className="whitespace-nowrap text-sm text-slate-900 tabular-nums">
													{formatDateSafe(item.tanggal_awal)} –{" "}
													{formatDateSafe(item.tanggal_akhir)}
												</div>
												<div className="mt-0.5 text-xs text-slate-500 tabular-nums">
													{item.jumlah} hari
												</div>
											</TableCell>
											<TableCell className="max-w-0 px-3 py-4">
												<div
													className="truncate text-sm font-medium text-slate-900"
													title={item.urgensi || "-"}
												>
													{item.urgensi || "-"}
												</div>
												<div
													className="mt-0.5 truncate text-xs text-slate-500"
													title={detailSubtitle}
												>
													{detailSubtitle}
												</div>
											</TableCell>
											<TableCell className="hidden max-w-[12rem] px-3 py-4 xl:table-cell">
												<div
													className="truncate text-sm text-slate-900"
													title={item.nama_pj || item.nik_pj || "-"}
												>
													{item.nama_pj || item.nik_pj || "-"}
												</div>
											</TableCell>
											<TableCell className="px-2 py-4">
												<div className="whitespace-nowrap">
													{getStatusBadge(item.status)}
												</div>
											</TableCell>
											<TableCell className="px-3 py-4 pr-4">
												{item.status !== "Disetujui" && (
													<Button
														variant="ghost"
														size="icon"
														className="size-10 min-h-10 min-w-10 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
														onClick={() => showDeleteDialog(item.no_pengajuan)}
														aria-label={`Hapus pengajuan ${item.no_pengajuan}`}
													>
														<Trash2 className="size-4" aria-hidden="true" />
													</Button>
												)}
											</TableCell>
										</TableRow>
									);
								})
							)}
						</TableBody>
					</Table>
				</div>
			</div>

			{/* Pagination */}
			{!loading && cuti.length > 0 && (
				<div className="mt-4 flex justify-center">
					<MobilePagination
						currentPage={pagination.currentPage}
						totalPages={pagination.totalPages}
						onPageChange={handlePageChange}
					/>
					<Pagination
						currentPage={pagination.currentPage}
						totalPages={pagination.totalPages}
						onPageChange={handlePageChange}
					/>
				</div>
			)}

			{/* Delete Confirmation Dialog */}
			<AlertDialog
				open={deleteDialog.isOpen}
				onOpenChange={(isOpen) =>
					setDeleteDialog({ isOpen, noPengajuan: null })
				}
			>
				<AlertDialogContent
					onCloseAutoFocus={handleDeleteDialogCloseAutoFocus}
				>
					<AlertDialogHeader>
						<AlertDialogTitle>Konfirmasi Hapus</AlertDialogTitle>
						<AlertDialogDescription>
							Apakah Anda yakin ingin menghapus pengajuan cuti ini? Tindakan ini
							tidak dapat dibatalkan.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Batal</AlertDialogCancel>
						<AlertDialogAction
							className="bg-red-600 text-white hover:bg-red-700"
							onClick={handleDelete}
						>
							Hapus
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
