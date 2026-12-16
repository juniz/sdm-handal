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
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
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
		let date = typeof dateString === "string" ? parseISO(dateString) : new Date(dateString);
		
		// Handle SQL timestamp format (YYYY-MM-DD HH:mm:ss) which isn't strict ISO
		if (!isValid(date) && typeof dateString === "string" && dateString.includes(" ")) {
			date = parseISO(dateString.replace(" ", "T"));
		}

		if (!isValid(date)) {
			// Fallback to new Date() if parseISO fails
			date = new Date(dateString);
		}

		if (!isValid(date)) return "-";
		return format(date, formatStr, { locale: id });
	} catch (error) {
		console.error("Date formatting error:", error);
		return "-";
	}
};

const Pagination = ({ currentPage, totalPages, onPageChange }) => {
	const pages = [];
	let startPage = Math.max(1, currentPage - 2);
	let endPage = Math.min(totalPages, currentPage + 2);

	// Selalu tampilkan 5 halaman jika tersedia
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
		<div className="hidden items-center justify-between px-2 py-4 min-[780px]:flex">
			<div className="flex items-center gap-2">
				<Button
					variant="outline"
					size="icon"
					onClick={() => onPageChange(currentPage - 1)}
					disabled={currentPage === 1}
					aria-label="Halaman sebelumnya"
				>
					<ChevronLeft className="h-4 w-4" aria-hidden="true" />
				</Button>

				{startPage > 1 && (
					<>
						<Button
							variant={currentPage === 1 ? "default" : "outline"}
							size="icon"
							onClick={() => onPageChange(1)}
							aria-label="Halaman 1"
						>
							1
						</Button>
						{startPage > 2 && <span className="px-2">...</span>}
					</>
				)}

				{pages.map((page) => (
					<Button
						key={page}
						variant={currentPage === page ? "default" : "outline"}
						size="icon"
						onClick={() => onPageChange(page)}
						aria-label={`Halaman ${page}`}
						aria-current={currentPage === page ? "page" : undefined}
					>
						{page}
					</Button>
				))}

				{endPage < totalPages && (
					<>
						{endPage < totalPages - 1 && <span className="px-2">...</span>}
						<Button
							variant={currentPage === totalPages ? "default" : "outline"}
							size="icon"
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
					onClick={() => onPageChange(currentPage + 1)}
					disabled={currentPage === totalPages}
					aria-label="Halaman berikutnya"
				>
					<ChevronRight className="h-4 w-4" aria-hidden="true" />
				</Button>
			</div>
		</div>
	);
};

const MobilePagination = ({ currentPage, totalPages, onPageChange }) => (
	<nav
		aria-label="Navigasi halaman izin"
		className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-2 shadow-sm min-[780px]:hidden"
	>
		<Button
			variant="ghost"
			size="icon"
			className="min-h-11 min-w-11 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
			onClick={() => onPageChange(currentPage - 1)}
			disabled={currentPage === 1}
			aria-label="Halaman sebelumnya"
		>
			<ChevronLeft className="size-5" aria-hidden="true" />
		</Button>
		<span className="text-sm font-medium text-slate-600">
			Halaman {currentPage} dari {totalPages}
		</span>
		<Button
			variant="ghost"
			size="icon"
			className="min-h-11 min-w-11 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
			onClick={() => onPageChange(currentPage + 1)}
			disabled={currentPage === totalPages}
			aria-label="Halaman berikutnya"
		>
			<ChevronRight className="size-5" aria-hidden="true" />
		</Button>
	</nav>
);

const getStatusBadge = (status) => {
	switch (status) {
		case "Proses Pengajuan":
			return (
				<Badge
					variant="outline"
					className="border-amber-200 bg-amber-50 text-amber-700"
				>
					{status}
				</Badge>
			);
		case "Disetujui":
			return (
				<Badge
					variant="outline"
					className="border-green-200 bg-green-50 text-green-700"
				>
					{status}
				</Badge>
			);
		case "Ditolak":
			return (
				<Badge
					variant="outline"
					className="border-red-200 bg-red-50 text-red-700"
				>
					{status}
				</Badge>
			);
		default:
			return (
				<Badge
					variant="outline"
					className="border-slate-200 bg-slate-100 text-slate-700"
				>
					{status}
				</Badge>
			);
	}
};

const MobileIzinRow = ({ item, onOpen }) => (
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
			<p className="truncate font-semibold text-slate-900">{item.no_pengajuan}</p>
			<p className="mt-0.5 text-[13px] text-slate-600">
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

const MobileIzinDetailSheet = ({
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
				<div className="mx-auto h-1.5 w-10 rounded-full bg-slate-300" aria-hidden="true" />
				<DialogHeader className="gap-1 text-left">
					<DialogTitle className="font-figtree text-xl text-slate-900">
						Detail pengajuan izin
					</DialogTitle>
					<DialogDescription className="text-slate-600">
						Informasi lengkap pengajuan {item.no_pengajuan}.
					</DialogDescription>
				</DialogHeader>

				<div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
					<div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
						<div>
							<p className="text-xs font-medium text-slate-500">No. Pengajuan</p>
							<p className="font-semibold text-slate-900">{item.no_pengajuan}</p>
						</div>
						{getStatusBadge(item.status)}
					</div>
					<dl className="divide-y divide-slate-100 px-4">
						<div className="py-3">
							<dt className="text-xs font-medium text-slate-500">Tanggal pengajuan</dt>
							<dd className="mt-1 text-sm text-slate-900">{formatDateSafe(item.tanggal)}</dd>
						</div>
						<div className="py-3">
							<dt className="text-xs font-medium text-slate-500">Periode izin</dt>
							<dd className="mt-1 text-sm text-slate-900">
								{formatDateSafe(item.tanggal_awal)} – {formatDateSafe(item.tanggal_akhir)}
							</dd>
						</div>
						<div className="py-3">
							<dt className="text-xs font-medium text-slate-500">Durasi</dt>
							<dd className="mt-1 text-sm text-slate-900">{item.jumlah} hari</dd>
						</div>
						<div className="py-3">
							<dt className="text-xs font-medium text-slate-500">Urgensi</dt>
							<dd className="mt-1 text-sm text-slate-900">{item.urgensi || "-"}</dd>
						</div>
						<div className="py-3">
							<dt className="text-xs font-medium text-slate-500">Kepentingan</dt>
							<dd className="mt-1 whitespace-pre-wrap text-sm text-slate-900">
								{item.kepentingan || "-"}
							</dd>
						</div>
						<div className="py-3">
							<dt className="text-xs font-medium text-slate-500">Penanggung jawab</dt>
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
							className="min-h-11 border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800"
							onClick={() => onDelete(item.no_pengajuan)}
						>
							<Trash2 className="mr-2 size-4" aria-hidden="true" />
							Hapus pengajuan
						</Button>
					)}
					<DialogClose asChild>
						<Button variant="outline" className="min-h-11">
							Tutup
						</Button>
					</DialogClose>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};

export default function DaftarIzin() {
	const [izin, setIzin] = useState([]);
	const [loading, setLoading] = useState(true);
	const [filterDate, setFilterDate] = useState({
		start: undefined,
		end: undefined,
		status: undefined,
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
	const [selectedIzin, setSelectedIzin] = useState(null);
	const selectedIzinTriggerRef = useRef(null);
	const mobileHistoryRef = useRef(null);
	const deleteOpenedFromSheetRef = useRef(false);
	const deleteConfirmedRef = useRef(false);

	useEffect(() => {
		if (!selectedIzin) return;

		const mediaQuery = window.matchMedia("(min-width: 780px)");
		const closeOnDesktop = (event) => {
			if (!event.matches) return;
			selectedIzinTriggerRef.current = null;
			deleteOpenedFromSheetRef.current = false;
			deleteConfirmedRef.current = false;
			setSelectedIzin(null);
		};

		closeOnDesktop(mediaQuery);
		mediaQuery.addEventListener("change", closeOnDesktop);
		return () => mediaQuery.removeEventListener("change", closeOnDesktop);
	}, [selectedIzin]);

	const fetchIzin = async (filters = {}, page = 1) => {
		try {
			setLoading(true);
			// Buat URL dengan parameter filter
			const url = new URL("/api/izin", window.location.origin);
			if (filters.start) {
				url.searchParams.append(
					"start_date",
					format(filters.start, "yyyy-MM-dd")
				);
			}
			if (filters.end) {
				url.searchParams.append("end_date", format(filters.end, "yyyy-MM-dd"));
			}
			if (filters.status) {
				url.searchParams.append("status", filters.status);
			}
			url.searchParams.append("page", page.toString());
			url.searchParams.append("limit", pagination.perPage.toString());

			const response = await fetch(url);
			const data = await response.json();
			if (data.status === "success") {
				setIzin(data.data);
				setPagination({
					currentPage: data.meta.currentPage,
					totalPages: data.meta.totalPages,
					total: data.meta.total,
					perPage: data.meta.perPage,
				});
			}
		} catch (error) {
			console.error("Error fetching izin:", error);
		} finally {
			setLoading(false);
		}
	};

	const onMount = useLatestCallback(() => {
		fetchIzin();
	});

	useEffect(() => {
		onMount();
	}, [onMount]);

	// Hanya fetch ulang saat filterDate berubah; fetchIzin membaca state lain yang tidak boleh memicu fetch
	const onFilterDateChange = useLatestCallback(() => {
		// Reset halaman ke 1 ketika filter berubah
		fetchIzin(filterDate, 1);
	});

	useEffect(() => {
		onFilterDateChange();
	}, [filterDate, onFilterDateChange]);

	const handlePageChange = (page) => {
		fetchIzin(filterDate, page);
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
			status: undefined,
		});
	};

	const handleDelete = async () => {
		if (deleteOpenedFromSheetRef.current) {
			deleteConfirmedRef.current = true;
		}

		try {
			const response = await fetch(
				`/api/izin?no_pengajuan=${deleteDialog.noPengajuan}`,
				{
					method: "DELETE",
				}
			);

			const data = await response.json();

			if (data.status === "success") {
				toast.success("Pengajuan izin berhasil dihapus");
				// Refresh data
				fetchIzin(filterDate, pagination.currentPage);
			} else {
				toast.error(data.message || "Gagal menghapus pengajuan izin");
			}
		} catch (error) {
			console.error("Error deleting izin:", error);
			toast.error("Gagal menghapus pengajuan izin");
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
		setSelectedIzin(null);
		showDeleteDialog(noPengajuan, true);
	};

	const handleMobileIzinOpen = (item, trigger) => {
		selectedIzinTriggerRef.current = trigger;
		setSelectedIzin(item);
	};

	const restoreMobileHistoryFocus = (preferOpener) => {
		const opener = selectedIzinTriggerRef.current;
		const target =
			preferOpener && opener?.isConnected ? opener : mobileHistoryRef.current;
		target?.focus();
		selectedIzinTriggerRef.current = null;
	};

	const handleDeleteDialogCloseAutoFocus = (event) => {
		if (!deleteOpenedFromSheetRef.current) return;

		event.preventDefault();
		restoreMobileHistoryFocus(!deleteConfirmedRef.current);
		deleteOpenedFromSheetRef.current = false;
		deleteConfirmedRef.current = false;
	};

	const hasActiveFilter = Boolean(
		filterDate.start || filterDate.end || filterDate.status
	);

	return (
		<div>
			{/* Filter bar, satu markup untuk semua lebar layar */}
			<section
				aria-label="Filter riwayat izin"
				className="mb-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
			>
				<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 xl:items-end">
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
					<div className="space-y-2 sm:col-span-2 lg:col-span-1">
						<label
							htmlFor="filter-status"
							className="block font-figtree text-xs font-semibold tracking-wide text-slate-700"
						>
							Status
						</label>
						<Select
							value={filterDate.status ?? "all"}
							onValueChange={(value) =>
								handleDateChange(
									value === "all" ? undefined : value,
									"status"
								)
							}
						>
							<SelectTrigger
								id="filter-status"
								className="h-11 min-h-11 w-full min-[780px]:h-10 min-[780px]:min-h-10"
							>
								<SelectValue placeholder="Semua status" />
							</SelectTrigger>
							<SelectContent>
								<SelectGroup>
									<SelectItem value="all">Semua status</SelectItem>
									<SelectItem value="Proses Pengajuan">
										Proses Pengajuan
									</SelectItem>
									<SelectItem value="Disetujui">Disetujui</SelectItem>
									<SelectItem value="Ditolak">Ditolak</SelectItem>
								</SelectGroup>
							</SelectContent>
						</Select>
					</div>
					<div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2 lg:col-span-3 xl:col-span-1 xl:justify-end">
						<p className="text-sm text-slate-600">
							Total{" "}
							<span className="font-semibold text-slate-900">
								{pagination.total}
							</span>{" "}
							izin
						</p>
						{hasActiveFilter && (
							<Button
								type="button"
								variant="outline"
								onClick={clearFilters}
								className="min-h-11 rounded-lg border-slate-300 px-4 text-slate-700 hover:bg-slate-50 min-[780px]:min-h-10"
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
				aria-label="Riwayat pengajuan izin"
				className="min-[780px]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
			>
				{loading ? (
					<MobileHistorySkeleton />
				) : izin.length === 0 ? (
					<div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
						<div className="mb-3 flex size-12 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
							<FileText className="size-6" aria-hidden="true" />
						</div>
						<p className="font-figtree font-semibold text-slate-900">
							{hasActiveFilter
								? "Tidak ada izin yang cocok"
								: "Belum ada pengajuan izin"}
						</p>
						<p className="mt-1 text-sm text-slate-600">
							{hasActiveFilter
								? "Ubah atau reset filter untuk melihat data lain."
								: "Ajukan izin lewat tab Pengajuan untuk memulai."}
						</p>
					</div>
				) : (
					<div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
						{izin.map((item) => (
							<div
								key={item.no_pengajuan}
								className="[&:not(:last-child)]:border-b [&:not(:last-child)]:border-slate-100"
							>
								<MobileIzinRow item={item} onOpen={handleMobileIzinOpen} />
							</div>
						))}
					</div>
				)}
			</div>

			<MobileIzinDetailSheet
				item={selectedIzin}
				open={Boolean(selectedIzin)}
				onOpenChange={(isOpen) => {
					if (!isOpen) setSelectedIzin(null);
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
					<Table className="min-w-[640px]">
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
										<TableCell className="w-full max-w-0 px-3 py-4">
											<Skeleton className="h-4 w-24" />
											<Skeleton className="mt-2 h-3 w-32 max-w-full" />
											<Skeleton className="mt-2 h-3 w-20 max-w-full xl:hidden" />
										</TableCell>
										<TableCell className="hidden px-3 py-4 xl:table-cell">
											<Skeleton className="h-4 w-24" />
										</TableCell>
										<TableCell className="px-3 py-4">
											<Skeleton className="h-5 w-24 rounded-full" />
										</TableCell>
										<TableCell className="px-3 py-4 pr-4">
											<Skeleton className="size-10" />
										</TableCell>
									</TableRow>
								))
							) : izin.length === 0 ? (
								<TableRow>
									<TableCell colSpan={6} className="py-12 text-center">
										<div className="flex flex-col items-center justify-center">
											<FileText
												className="mb-2 size-10 text-slate-300"
												aria-hidden="true"
											/>
											<p className="font-medium text-slate-700">
												{hasActiveFilter
													? "Tidak ada izin yang cocok"
													: "Belum ada pengajuan izin"}
											</p>
											<p className="mt-1 text-sm text-slate-500">
												{hasActiveFilter
													? "Ubah atau reset filter untuk melihat data lain."
													: "Ajukan izin lewat tab Pengajuan untuk memulai."}
											</p>
										</div>
									</TableCell>
								</TableRow>
							) : (
								izin.map((item) => {
									const startYear = formatDateSafe(item.tanggal_awal, "yyyy");
									const endYear = formatDateSafe(item.tanggal_akhir, "yyyy");
									const periodeLabel =
										startYear === endYear
											? `${formatDateSafe(item.tanggal_awal, "dd MMM")} – ${formatDateSafe(item.tanggal_akhir, "dd MMM yyyy")}`
											: `${formatDateSafe(item.tanggal_awal)} – ${formatDateSafe(item.tanggal_akhir)}`;
									const penanggungJawab = item.nama_pj || item.nik_pj || "-";

									return (
										<TableRow
											key={item.no_pengajuan}
											className="border-slate-100 hover:bg-slate-50"
										>
											<TableCell className="px-3 py-4 pl-4">
												<div className="text-sm font-medium text-slate-900 tabular-nums">
													{item.no_pengajuan}
												</div>
												<div className="mt-0.5 text-xs text-slate-500 tabular-nums">
													Diajukan {formatDateSafe(item.tanggal)}
												</div>
											</TableCell>
											<TableCell className="px-3 py-4">
												<div className="whitespace-nowrap text-sm text-slate-900 tabular-nums">
													{periodeLabel}
												</div>
												<div className="mt-0.5 text-xs text-slate-500 tabular-nums">
													{item.jumlah} hari
												</div>
											</TableCell>
											<TableCell className="w-full max-w-0 px-3 py-4">
												<div
													className="truncate text-sm font-medium text-slate-900"
													title={item.urgensi}
												>
													{item.urgensi || "-"}
												</div>
												<div
													className="mt-0.5 truncate text-xs text-slate-500"
													title={item.kepentingan}
												>
													{item.kepentingan || "-"}
												</div>
												<div
													className="mt-0.5 truncate text-xs text-slate-500 xl:hidden"
													title={penanggungJawab}
												>
													PJ: {penanggungJawab}
												</div>
											</TableCell>
											<TableCell className="hidden px-3 py-4 xl:table-cell">
												<div
													className="max-w-40 truncate text-sm text-slate-900"
													title={penanggungJawab}
												>
													{penanggungJawab}
												</div>
											</TableCell>
											<TableCell className="px-3 py-4">
												<div className="whitespace-nowrap">
													{getStatusBadge(item.status)}
												</div>
											</TableCell>
											<TableCell className="px-3 py-4 pr-4">
												{item.status !== "Disetujui" && (
													<Button
														variant="ghost"
														size="icon"
														className="size-10 min-h-10 min-w-10 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700"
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
			{!loading && izin.length > 0 && (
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
							Apakah Anda yakin ingin menghapus pengajuan izin ini? Tindakan ini
							tidak dapat dibatalkan.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Batal</AlertDialogCancel>
						<AlertDialogAction
							className="bg-red-600 hover:bg-red-700"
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
