import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handlePenilaianError,
	penilaianError,
	toInt,
} from "@/lib/penilaian-proxy";

const REKAP_QUERY = `
	query GetRekapBulananList(
		$bulan: Int!
		$tahun: Int!
		$departemen: String
		$nama: String
		$status: String
		$page: Int
		$limit: Int
	) {
		rekapBulananList(
			bulan: $bulan
			tahun: $tahun
			departemen: $departemen
			nama: $nama
			status: $status
			page: $page
			limit: $limit
		) {
			data {
				id
				pegawai_id
				bulan
				tahun
				total_hari_jadwal
				hari_approved
				hari_approved_bonus
				gap_hari
				rata_skor_total
				nominal_jasa_dasar
				pengurang_jasa
				nominal_jasa_tambahan
				jasa_bagian_unit
				nominal_jasa_final
				status_rekap
				nama
				nik
				nama_departemen
			}
			meta {
				page
				limit
				totalItems
				totalPages
			}
			summary {
				totalJasaDasar
				totalPengurang
				totalJasaTambahan
				totalJasaFinal
				avgMonthlyScore
				totalLocked
				totalEmployees
			}
		}
	}
`;

export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const rawBulan = searchParams.get("bulan");
		const rawTahun = searchParams.get("tahun");
		if (!rawBulan || !rawTahun) {
			return penilaianError("Bulan dan tahun diperlukan");
		}

		const bulan = toInt(rawBulan);
		const tahun = toInt(rawTahun);
		const rawPage = searchParams.get("page");
		const rawLimit = searchParams.get("limit");
		const page = rawPage ? toInt(rawPage) : 1;
		const limit = rawLimit ? toInt(rawLimit) : 10;

		if (
			bulan === undefined ||
			tahun === undefined ||
			page === undefined ||
			limit === undefined
		) {
			return penilaianError(
				"Parameter bulan, tahun, page, dan limit harus berupa angka"
			);
		}

		const data = await gqlServer(REKAP_QUERY, {
			bulan,
			tahun,
			departemen: searchParams.get("departemen") || "ALL",
			nama: searchParams.get("nama") || "",
			status: searchParams.get("status") || "ALL",
			page,
			limit,
		});
		const result = data?.rekapBulananList || {};

		return NextResponse.json({
			success: true,
			data: result.data || [],
			meta: result.meta || { page, limit, totalItems: 0, totalPages: 0 },
			summary: result.summary || {
				totalJasaDasar: 0,
				totalPengurang: 0,
				totalJasaTambahan: 0,
				totalJasaFinal: 0,
				avgMonthlyScore: 0,
				totalLocked: 0,
				totalEmployees: 0,
			},
		});
	} catch (error) {
		return handlePenilaianError(error, "Error in GET /api/penilaian/rekap");
	}
}
