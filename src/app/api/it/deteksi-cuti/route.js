import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import { handleDeteksiCutiError, parseJsonBody } from "@/lib/absensi-proxy";

const DETEKSI_CUTI_QUERY = `
	query GetDeteksiCuti($filter: DeteksiCutiFilterInput) {
		deteksiCuti(filter: $filter) {
			summary {
				total_cuti_shift
				approved_100
				perlu_bypass
			}
			items {
				pegawai_id
				pegawai_nama
				nik
				departemen
				departemen_nama
				no_pengajuan
				urgensi
				nilai_kondisi
				tanggal
				shift
				status_bypass
				penilaian_id
				penilaian_status
				skor_total
				sumber_absensi
				ref_cuti_no
				ref_izin_no
				jenis_dispensasi
			}
		}
	}
`;

const BYPASS_CUTI_MUTATION = `
	mutation BypassCuti($input: BypassCutiInput!) {
		bypassCuti(input: $input) {
			success
			message
			processedCount
		}
	}
`;

export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const tanggalAwal = searchParams.get("tanggal_awal");
		const tanggalAkhir = searchParams.get("tanggal_akhir");
		const departemen = searchParams.get("departemen");
		const statusFilter = searchParams.get("status_filter");
		const tipeDispensasi = searchParams.get("tipe_dispensasi");
		const searchTerm = searchParams.get("search");

		const filter = {};
		if (tanggalAwal) filter.tanggalAwal = tanggalAwal;
		if (tanggalAkhir) filter.tanggalAkhir = tanggalAkhir;
		if (departemen && departemen !== "ALL") filter.departemen = departemen;
		if (statusFilter && statusFilter !== "ALL") filter.statusFilter = statusFilter;
		if (tipeDispensasi && tipeDispensasi !== "ALL") {
			filter.tipeDispensasi =
				tipeDispensasi === "cuti"
					? "CUTI"
					: tipeDispensasi === "izin_dinas"
						? "DINAS_LUAR"
						: tipeDispensasi;
		}
		if (searchTerm) filter.searchTerm = searchTerm;

		const gqlData = await gqlServer(DETEKSI_CUTI_QUERY, {
			filter: Object.keys(filter).length > 0 ? filter : undefined,
		});
		const result = gqlData?.deteksiCuti;

		return NextResponse.json({
			success: true,
			summary: result?.summary || {
				total_cuti_shift: 0,
				approved_100: 0,
				perlu_bypass: 0,
			},
			data: result?.items || [],
		});
	} catch (error) {
		return handleDeteksiCutiError(error, "Error in GET /api/it/deteksi-cuti");
	}
}

export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		const items = body?.items;

		if (!Array.isArray(items) || items.length === 0) {
			return NextResponse.json(
				{ success: false, error: "Data items tidak boleh kosong" },
				{ status: 400 }
			);
		}
		if (items.length > 500) {
			return NextResponse.json(
				{ success: false, error: "Jumlah item maksimal 500" },
				{ status: 400 }
			);
		}

		const validItems = items
			.filter(
				(item) =>
					item?.pegawai_id !== undefined &&
					item?.pegawai_id !== null &&
					item?.pegawai_id !== "" &&
					Number.isFinite(Number(item.pegawai_id)) &&
					item?.tanggal
			)
			.map((item) => ({
				pegawai_id: Number(item.pegawai_id),
				tanggal: String(item.tanggal),
				...(item.nik ? { nik: String(item.nik) } : {}),
				...(item.no_pengajuan ? { no_pengajuan: String(item.no_pengajuan) } : {}),
				...(item.urgensi ? { urgensi: String(item.urgensi) } : {}),
				...(item.shift ? { shift: String(item.shift) } : {}),
				...(item.jenis_dispensasi
					? { jenis_dispensasi: String(item.jenis_dispensasi) }
					: {}),
			}));

		if (validItems.length === 0) {
			return NextResponse.json({
				success: true,
				message: "Berhasil memproses 0 data cuti menjadi Disetujui (100%)",
				processed_count: 0,
			});
		}

		const gqlData = await gqlServer(BYPASS_CUTI_MUTATION, {
			input: { items: validItems },
		});
		const result = gqlData?.bypassCuti;
		const processedCount = result?.processedCount ?? 0;

		return NextResponse.json({
			success: Boolean(result?.success ?? true),
			message:
				result?.message ||
				`Berhasil memproses ${processedCount} data cuti menjadi Disetujui (100%)`,
			processed_count: processedCount,
		});
	} catch (error) {
		return handleDeteksiCutiError(error, "Error in POST /api/it/deteksi-cuti");
	}
}
