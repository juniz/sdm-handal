"use client";

import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import PengajuanIzinForm from "./components/PengajuanIzinForm";
import DaftarIzin from "./components/DaftarIzin";

export default function IzinPage() {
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
							Izin
						</h1>
						<p className="mt-1 text-sm text-slate-600">
							Ajukan izin dan pantau riwayat pengajuan Anda.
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
						<PengajuanIzinForm />
					</TabsContent>
					<TabsContent value="daftar" className="mt-4">
						<DaftarIzin />
					</TabsContent>
				</Tabs>
			</div>
		</div>
	);
}
