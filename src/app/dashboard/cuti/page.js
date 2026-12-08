"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Send } from "lucide-react";
import { toast } from "sonner";
import moment from "moment";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/DatePicker";
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PegawaiCombobox } from "@/components/PegawaiCombobox";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import CutiList from "./list/page";

const panelClass = "rounded-xl border border-slate-200 bg-white shadow-sm";
const sectionTitleClass =
	"border-b border-slate-200 px-4 py-3 font-figtree text-sm font-bold text-slate-900";
const labelClass =
	"flex items-center gap-0.5 font-figtree text-xs font-semibold tracking-wide text-slate-700";
const requiredMark = (
	<span className="text-red-600" aria-hidden="true">
		*
	</span>
);

const ErrorText = ({ children }) =>
	children ? (
		<p className="text-xs font-medium text-red-600">{children}</p>
	) : null;

function PengajuanCutiForm() {
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [form, setForm] = useState({
		tanggal_awal: "",
		tanggal_akhir: "",
		nik_pj: "",
		urgensi: "Tahunan",
		kepentingan: "",
		alamat: "",
		status: "Proses Pengajuan",
	});

	const [date, setDate] = useState({
		tanggal_awal: undefined,
		tanggal_akhir: undefined,
	});

	const [errors, setErrors] = useState({
		tanggal_awal: "",
		tanggal_akhir: "",
		nik_pj: "",
		kepentingan: "",
		urgensi: "",
		alamat: "",
	});

	const today = new Date();
	today.setHours(0, 0, 0, 0);

	const validateDates = () => {
		const newErrors = {};
		const currentDay = new Date();
		currentDay.setHours(0, 0, 0, 0);

		if (!date.tanggal_awal) {
			newErrors.tanggal_awal = "Tanggal awal wajib diisi";
		} else if (date.tanggal_awal < currentDay) {
			newErrors.tanggal_awal = "Tanggal awal tidak boleh kurang dari hari ini";
		}

		if (!date.tanggal_akhir) {
			newErrors.tanggal_akhir = "Tanggal akhir wajib diisi";
		} else if (date.tanggal_akhir < date.tanggal_awal) {
			newErrors.tanggal_akhir =
				"Tanggal akhir tidak boleh kurang dari tanggal awal";
		}

		setErrors(newErrors);
		return Object.keys(newErrors).length === 0;
	};

	const handleDateChange = (value, field) => {
		setDate((prev) => ({ ...prev, [field]: value }));
		setForm((prev) => ({
			...prev,
			[field]: value ? moment(value).format("YYYY-MM-DD") : "",
		}));
		setErrors((prev) => ({ ...prev, [field]: "" }));
	};

	const handleChange = (e) => {
		const { name, value } = e.target;
		setForm({ ...form, [name]: value });
		setErrors((prev) => ({ ...prev, [name]: "" }));
	};

	const handlePegawaiChange = (value) => {
		setForm((prev) => ({ ...prev, nik_pj: value }));
		setErrors((prev) => ({ ...prev, nik_pj: "" }));
	};

	const validateForm = () => {
		const newErrors = {};

		if (!form.nik_pj) {
			newErrors.nik_pj = "Penanggung jawab wajib dipilih";
		}
		if (!form.kepentingan) {
			newErrors.kepentingan = "Kepentingan wajib diisi";
		}
		if (!form.alamat) {
			newErrors.alamat = "Alamat selama cuti wajib diisi";
		}

		setErrors(newErrors);
		return Object.keys(newErrors).length === 0;
	};

	const handleSubmit = async (e) => {
		e.preventDefault();
		if (!validateDates() || !validateForm()) {
			toast.error("Mohon lengkapi semua field yang wajib diisi");
			return;
		}

		try {
			setIsSubmitting(true);

			const response = await fetch("/api/cuti", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					tanggal_awal: form.tanggal_awal,
					tanggal_akhir: form.tanggal_akhir,
					urgensi: form.urgensi,
					kepentingan: form.kepentingan,
					alamat: form.alamat,
					nik_pj: form.nik_pj,
				}),
			});

			const data = await response.json();

			if (data.status === "success") {
				toast.success("Pengajuan cuti berhasil disimpan");
				setForm({
					tanggal_awal: "",
					tanggal_akhir: "",
					nik_pj: "",
					urgensi: "Tahunan",
					kepentingan: "",
					alamat: "",
					status: "Proses Pengajuan",
				});
				setDate({
					tanggal_awal: undefined,
					tanggal_akhir: undefined,
				});
			} else {
				throw new Error(data.message || "Terjadi kesalahan");
			}
		} catch (error) {
			console.error("Error submitting form:", error);
			toast.error(error.message || "Gagal menyimpan pengajuan cuti");
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<form
			onSubmit={handleSubmit}
			className="space-y-6 max-[767px]:pb-[calc(11rem+env(safe-area-inset-bottom))]"
		>
			<div className="grid gap-5 min-[780px]:grid-cols-2 min-[780px]:items-start min-[780px]:gap-6">
				<section
					aria-labelledby="periode-title"
					className={`${panelClass} min-[780px]:col-span-2`}
				>
					<h2 id="periode-title" className={sectionTitleClass}>
						Periode Cuti
					</h2>
					<div className="grid gap-4 p-4 min-[780px]:grid-cols-2">
						<div className="space-y-2">
							<label className={labelClass}>
								{requiredMark}
								Tanggal Awal
							</label>
							<DatePicker
								value={date.tanggal_awal}
								onChange={(value) => handleDateChange(value, "tanggal_awal")}
								placeholder="Pilih tanggal awal"
								minDate={today}
								className={`h-11 min-[780px]:h-10 ${
									errors.tanggal_awal
										? "border-red-500 hover:border-red-500 focus:ring-red-200"
										: ""
								}`}
							/>
							<ErrorText>{errors.tanggal_awal}</ErrorText>
						</div>

						<div className="space-y-2">
							<label className={labelClass}>
								{requiredMark}
								Tanggal Akhir
							</label>
							<DatePicker
								value={date.tanggal_akhir}
								onChange={(value) => handleDateChange(value, "tanggal_akhir")}
								placeholder="Pilih tanggal akhir"
								minDate={date.tanggal_awal}
								className={`h-11 min-[780px]:h-10 ${
									errors.tanggal_akhir
										? "border-red-500 hover:border-red-500 focus:ring-red-200"
										: ""
								}`}
							/>
							<ErrorText>{errors.tanggal_akhir}</ErrorText>
						</div>
					</div>
				</section>

				<section aria-labelledby="detail-title" className={panelClass}>
					<h2 id="detail-title" className={sectionTitleClass}>
						Detail Cuti
					</h2>
					<div className="space-y-4 p-4">
						<div className="space-y-2">
							<label htmlFor="urgensi" className={labelClass}>
								{requiredMark}
								Jenis Cuti
							</label>
							<Select
								value={form.urgensi}
								onValueChange={(value) => {
									setForm({ ...form, urgensi: value });
									setErrors((prev) => ({ ...prev, urgensi: "" }));
								}}
							>
								<SelectTrigger
									id="urgensi"
									aria-invalid={Boolean(errors.urgensi)}
									className={`min-h-11 w-full bg-white min-[780px]:min-h-10 ${
										errors.urgensi
											? "border-red-500 focus-visible:ring-red-200"
											: ""
									}`}
								>
									<SelectValue placeholder="Pilih jenis cuti" />
								</SelectTrigger>
								<SelectContent>
									<SelectGroup>
										<SelectItem value="Tahunan">Cuti Tahunan</SelectItem>
										<SelectItem value="Sakit">Cuti Sakit</SelectItem>
										<SelectItem value="Istimewa">Cuti Istimewa</SelectItem>
										<SelectItem value="Ibadah Keagamaan">
											Cuti Ibadah Keagamaan
										</SelectItem>
										<SelectItem value="Melahirkan">Cuti Melahirkan</SelectItem>
										<SelectItem value="Di Luar Tanggungan">
											Cuti Di Luar Tanggungan
										</SelectItem>
									</SelectGroup>
								</SelectContent>
							</Select>
							<ErrorText>{errors.urgensi}</ErrorText>
						</div>

						<div className="space-y-2">
							<label htmlFor="kepentingan" className={labelClass}>
								{requiredMark}
								Kepentingan
							</label>
							<Textarea
								id="kepentingan"
								name="kepentingan"
								value={form.kepentingan}
								onChange={handleChange}
								required
								aria-invalid={Boolean(errors.kepentingan)}
								placeholder="Jelaskan kepentingan cuti..."
								className={`min-h-24 bg-white ${
									errors.kepentingan
										? "border-red-500 focus-visible:ring-red-200"
										: ""
								}`}
							/>
							<ErrorText>{errors.kepentingan}</ErrorText>
						</div>

						<div className="space-y-2">
							<label htmlFor="alamat" className={labelClass}>
								{requiredMark}
								Alamat Selama Cuti
							</label>
							<Textarea
								id="alamat"
								name="alamat"
								value={form.alamat}
								onChange={handleChange}
								required
								aria-invalid={Boolean(errors.alamat)}
								placeholder="Masukkan alamat lengkap selama cuti..."
								className={`min-h-24 bg-white ${
									errors.alamat
										? "border-red-500 focus-visible:ring-red-200"
										: ""
								}`}
							/>
							<ErrorText>{errors.alamat}</ErrorText>
						</div>
					</div>
				</section>

				<section aria-labelledby="handover-title" className={panelClass}>
					<h2 id="handover-title" className={sectionTitleClass}>
						Serah Terima
					</h2>
					<div className="space-y-2 p-4">
						<label className={labelClass}>
							{requiredMark}
							Penanggung Jawab
						</label>
						<PegawaiCombobox
							value={form.nik_pj}
							onValueChange={handlePegawaiChange}
							error={errors.nik_pj}
						/>
					</div>
				</section>
			</div>

			<div className="flex justify-end pt-2 max-[767px]:fixed max-[767px]:inset-x-0 max-[767px]:bottom-[calc(5.5rem+env(safe-area-inset-bottom))] max-[767px]:z-50 max-[767px]:border-t max-[767px]:border-slate-200 max-[767px]:bg-white max-[767px]:px-4 max-[767px]:pb-4 max-[767px]:pt-3">
				<Button
					type="submit"
					className="min-h-11 w-full gap-2 rounded-lg bg-sky-600 px-8 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-sky-700 focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 disabled:opacity-60 md:w-auto max-[767px]:min-h-12"
					disabled={isSubmitting}
				>
					{isSubmitting ? (
						<>
							<span
								className="size-5 animate-spin rounded-full border-2 border-white border-t-transparent"
								aria-hidden="true"
							/>
							<span>Menyimpan...</span>
						</>
					) : (
						<>
							<Send className="size-4" aria-hidden="true" />
							<span>Ajukan Cuti</span>
						</>
					)}
				</Button>
			</div>
		</form>
	);
}

export default function CutiPage() {
	const router = useRouter();

	return (
		<div className="min-h-[80vh] bg-slate-50">
			<div className="mx-auto w-full max-w-6xl px-4 py-5 md:px-6 md:py-6">
				<header className="mb-5 flex items-start gap-3 md:mb-6">
					<button
						type="button"
						onClick={() => router.back()}
						className="-ml-2 flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 min-[780px]:hidden"
						aria-label="Kembali ke halaman sebelumnya"
					>
						<ChevronLeft className="size-5" aria-hidden="true" />
					</button>
					<div className="min-w-0">
						<h1 className="font-figtree text-2xl font-bold tracking-tight text-slate-900">
							Cuti
						</h1>
						<p className="mt-1 text-sm text-slate-600">
							Ajukan cuti dan pantau riwayat pengajuan Anda.
						</p>
					</div>
				</header>

				<Tabs defaultValue="pengajuan" className="w-full">
					<TabsList className="grid h-12 w-full grid-cols-2 rounded-lg bg-slate-100 p-0.5 min-[780px]:h-10 min-[780px]:max-w-xs">
						<TabsTrigger
							value="pengajuan"
							className="h-11 rounded-md font-figtree text-sm font-semibold text-slate-600 transition-colors focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm min-[780px]:h-9"
						>
							Pengajuan
						</TabsTrigger>
						<TabsTrigger
							value="daftar"
							className="h-11 rounded-md font-figtree text-sm font-semibold text-slate-600 transition-colors focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm min-[780px]:h-9"
						>
							Riwayat
						</TabsTrigger>
					</TabsList>
					<TabsContent value="pengajuan" className="mt-4">
						<PengajuanCutiForm />
					</TabsContent>
					<TabsContent value="daftar" className="mt-4">
						<CutiList />
					</TabsContent>
				</Tabs>
			</div>
		</div>
	);
}
