import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handleLeaveError,
	leaveError,
	parseJsonBody,
	parseLeavePagination,
} from "@/lib/absensi-proxy";

const CUTI_LIST_QUERY = `
	query CutiList($filter: CutiFilterInput) {
		cutiList(filter: $filter) {
			data {
				no_pengajuan
				tanggal
				tanggal_awal
				tanggal_akhir
				nik
				urgensi
				alamat
				jumlah
				kepentingan
				nik_pj
				status
				nama_pegawai
				nama_pj
			}
			meta {
				total
				totalPages
				currentPage
				perPage
				from
				to
			}
		}
	}
`;

const CREATE_CUTI_MUTATION = `
	mutation CreateCuti($input: CreateCutiInput!) {
		createCuti(input: $input) {
			no_pengajuan
			message
		}
	}
`;

const DELETE_CUTI_MUTATION = `
	mutation DeleteCuti($no_pengajuan: String!) {
		deleteCuti(no_pengajuan: $no_pengajuan) {
			success
			message
		}
	}
`;

/**
 * @route GET /api/cuti
 * @description Mengambil daftar pengajuan cuti dengan pagination
 */
export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const pagination = parseLeavePagination(searchParams);
		if (pagination.error) return pagination.error;

		const startDate = searchParams.get("start_date");
		const endDate = searchParams.get("end_date");
		const filter = {
			page: pagination.page,
			limit: pagination.limit,
			...(startDate ? { start_date: startDate } : {}),
			...(endDate ? { end_date: endDate } : {}),
		};

		const gqlData = await gqlServer(CUTI_LIST_QUERY, { filter });
		const result = gqlData?.cutiList;

		return NextResponse.json({
			status: "success",
			message: "Data pengajuan cuti berhasil diambil",
			data: result?.data || [],
			meta: result?.meta || {
				total: 0,
				totalPages: 0,
				currentPage: pagination.page,
				perPage: pagination.limit,
				from: 0,
				to: 0,
			},
		});
	} catch (error) {
		return handleLeaveError(
			error,
			"[API] Error fetching cuti",
			"Gagal mengambil data pengajuan cuti"
		);
	}
}

/**
 * @route POST /api/cuti
 * @description Menyimpan pengajuan cuti baru
 */
export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body || typeof body !== "object") {
			return leaveError("Payload tidak valid");
		}

		const { tanggal_awal, tanggal_akhir, urgensi, kepentingan, alamat, nik_pj } = body;

		if (!tanggal_awal || !tanggal_akhir) {
			return leaveError("Tanggal awal dan akhir wajib diisi");
		}
		if (!urgensi) {
			return leaveError("Urgensi wajib dipilih");
		}
		if (!kepentingan) {
			return leaveError("Kepentingan wajib diisi");
		}
		if (!alamat) {
			return leaveError("Alamat selama cuti wajib diisi");
		}
		if (!nik_pj) {
			return leaveError("Penanggung jawab wajib dipilih");
		}

		const gqlData = await gqlServer(CREATE_CUTI_MUTATION, {
			input: {
				tanggal_awal: String(tanggal_awal),
				tanggal_akhir: String(tanggal_akhir),
				urgensi: String(urgensi),
				kepentingan: String(kepentingan),
				alamat: String(alamat),
				nik_pj: String(nik_pj),
			},
		});
		const result = gqlData?.createCuti;

		return NextResponse.json({
			status: "success",
			message: result?.message || "Pengajuan cuti berhasil disimpan",
			data: {
				no_pengajuan: result?.no_pengajuan,
			},
		});
	} catch (error) {
		return handleLeaveError(
			error,
			"[API] Error saving cuti",
			"Gagal menyimpan pengajuan cuti"
		);
	}
}

/**
 * @route DELETE /api/cuti
 * @description Menghapus pengajuan cuti yang belum disetujui
 */
export async function DELETE(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const noPengajuan = searchParams.get("no_pengajuan");
		if (!noPengajuan) {
			return leaveError("No pengajuan tidak ditemukan");
		}

		const gqlData = await gqlServer(DELETE_CUTI_MUTATION, {
			no_pengajuan: noPengajuan,
		});

		return NextResponse.json({
			status: "success",
			message: gqlData?.deleteCuti?.message || "Pengajuan cuti berhasil dihapus",
		});
	} catch (error) {
		return handleLeaveError(
			error,
			"[API] Error deleting cuti",
			"Gagal menghapus pengajuan cuti"
		);
	}
}
