"use client";

import { useState } from "react";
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
import { Send, Info } from "lucide-react";
import { toast } from "sonner";
import moment from "moment";

const panelClass =
	"rounded-xl border border-slate-200 bg-white shadow-sm";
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

export default function PengajuanIzinForm() {
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [form, setForm] = useState({
		tanggal_awal: "",
		tanggal_akhir: "",
		nik_pj: "",
		urgensi: "none",
		kepentingan: "",
		status: "Proses Pengajuan",
	});

	const [date, setDate] = useState({
		tanggal_awal: undefined,
		tanggal_akhir: undefined,
	});

	const [errors, setErrors] = useState({});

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

	const handleUrgensiChange = (value) => {
		setForm({ ...form, urgensi: value });
		setErrors((prev) => ({ ...prev, urgensi: "" }));
	};

	const validateForm = () => {
		const newErrors = {};
		const today = new Date();
		today.setHours(0, 0, 0, 0);

		// Validasi tanggal awal
		if (!date.tanggal_awal) {
			newErrors.tanggal_awal = "Tanggal awal wajib diisi";
		} else if (date.tanggal_awal < today) {
			newErrors.tanggal_awal = "Tanggal awal tidak boleh kurang dari hari ini";
		}

		// Validasi tanggal akhir
		if (!date.tanggal_akhir) {
			newErrors.tanggal_akhir = "Tanggal akhir wajib diisi";
		} else if (date.tanggal_akhir < date.tanggal_awal) {
			newErrors.tanggal_akhir =
				"Tanggal akhir tidak boleh kurang dari tanggal awal";
		}

		// Validasi urgensi
		if (!form.urgensi || form.urgensi === "none") {
			newErrors.urgensi = "Urgensi wajib dipilih";
		}

		// Validasi kepentingan
		if (!form.kepentingan || form.kepentingan.trim() === "") {
			newErrors.kepentingan = "Kepentingan wajib diisi";
		}

		// Validasi penanggung jawab
		if (!form.nik_pj) {
			newErrors.nik_pj = "Penanggung jawab wajib dipilih";
		}

		setErrors(newErrors);
		return Object.keys(newErrors).length === 0;
	};

	const handleSubmit = async (e) => {
		e.preventDefault();
		if (validateForm()) {
			try {
				setIsSubmitting(true);

				const response = await fetch("/api/izin", {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						tanggal_awal: form.tanggal_awal,
						tanggal_akhir: form.tanggal_akhir,
						urgensi: form.urgensi === "none" ? "" : form.urgensi,
						kepentingan: form.kepentingan,
						nik_pj: form.nik_pj,
					}),
				});

				const data = await response.json();

				if (data.status === "success") {
					toast.success("Pengajuan izin berhasil disimpan");
					// Reset form
					setForm({
						tanggal_awal: "",
						tanggal_akhir: "",
						nik_pj: "",
						urgensi: "none",
						kepentingan: "",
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
				toast.error(error.message || "Gagal menyimpan pengajuan izin");
			} finally {
				setIsSubmitting(false);
			}
		} else {
			toast.error("Mohon lengkapi semua field yang wajib diisi");
		}
	};

	return (
		<form
			onSubmit={handleSubmit}
			className="space-y-6 max-[767px]:pb-[calc(11rem+env(safe-area-inset-bottom))]"
		>
			<div className="grid gap-5 min-[780px]:grid-cols-2 min-[780px]:gap-6">
				<section
					aria-labelledby="periode-title"
					className={`${panelClass} min-[780px]:col-span-2`}
				>
					<h2 id="periode-title" className={sectionTitleClass}>
						Periode Izin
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
						Detail Izin
					</h2>
					<div className="space-y-4 p-4">
						<div className="space-y-2">
							<label htmlFor="urgensi" className={labelClass}>
								{requiredMark}
								Urgensi
							</label>
							<Select value={form.urgensi} onValueChange={handleUrgensiChange}>
								<SelectTrigger
									id="urgensi"
									aria-invalid={Boolean(errors.urgensi)}
									className={`min-h-11 w-full bg-white min-[780px]:min-h-10 ${
										errors.urgensi
											? "border-red-500 focus-visible:ring-red-200"
											: ""
									}`}
								>
									<SelectValue placeholder="Pilih urgensi" />
								</SelectTrigger>
								<SelectContent>
									<SelectGroup>
										<SelectItem value="none">Pilih Urgensi</SelectItem>
										<SelectItem value="Dinas Dalam Kota">
											Dinas Dalam Kota
										</SelectItem>
										<SelectItem value="Dinas Luar Kota">
											Dinas Luar Kota
										</SelectItem>
										<SelectItem value="Lain-lain">Lain-lain</SelectItem>
									</SelectGroup>
								</SelectContent>
							</Select>
							<ErrorText>{errors.urgensi}</ErrorText>
							{form.urgensi === "Dinas Dalam Kota" && (
								<div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 p-3">
									<Info
										className="mt-0.5 size-4 shrink-0 text-sky-600"
										aria-hidden="true"
									/>
									<p className="text-sm text-slate-700">
										<strong>Informasi:</strong> Dinas dalam kota yang waktunya
										lebih dari 8 jam tidak wajib presensi.
									</p>
								</div>
							)}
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
								placeholder="Jelaskan kepentingan izin..."
								className={`min-h-28 bg-white ${
									errors.kepentingan
										? "border-red-500 focus-visible:ring-red-200"
										: ""
								}`}
							/>
							<ErrorText>{errors.kepentingan}</ErrorText>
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
							<span>Ajukan Izin</span>
						</>
					)}
				</Button>
			</div>
		</form>
	);
}
