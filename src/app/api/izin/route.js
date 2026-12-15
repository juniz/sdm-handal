import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handleLeaveError,
	leaveError,
	parseJsonBody,
	parseLeavePagination,
} from "@/lib/absensi-proxy";

const IZIN_LIST_QUERY = `
	query IzinList($filter: IzinFilterInput) {
		izinList(filter: $filter) {
			data {
				no_pengajuan
				tanggal
				tanggal_awal
				tanggal_akhir
				nik
				urgensi
				kepentingan
				jumlah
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

const CREATE_IZIN_MUTATION = `
	mutation CreateIzin($input: CreateIzinInput!) {
		createIzin(input: $input) {
			no_pengajuan
			message
		}
	}
`;

const DELETE_IZIN_MUTATION = `
	mutation DeleteIzin($no_pengajuan: String!) {
		deleteIzin(no_pengajuan: $no_pengajuan) {
			success
			message
		}
	}
`;

/**
 * @route GET /api/izin
 * @description Mengambil daftar pengajuan izin dengan pagination
 */
export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const pagination = parseLeavePagination(searchParams);
		if (pagination.error) return pagination.error;

		const startDate = searchParams.get("start_date");
		const endDate = searchParams.get("end_date");
		const status = searchParams.get("status");
		const filter = {
			page: pagination.page,
			limit: pagination.limit,
			...(startDate ? { start_date: startDate } : {}),
			...(endDate ? { end_date: endDate } : {}),
			...(status ? { status } : {}),
		};

		const gqlData = await gqlServer(IZIN_LIST_QUERY, { filter });
		const result = gqlData?.izinList;

		return NextResponse.json({
			status: "success",
			message: "Data pengajuan izin berhasil diambil",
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
			"[API] Error fetching izin",
			"Gagal mengambil data pengajuan izin"
		);
	}
}

/**
 * @route POST /api/izin
 * @description Menyimpan pengajuan izin baru
 */
export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body || typeof body !== "object") {
			return leaveError("Payload tidak valid");
		}

		const { tanggal_awal, tanggal_akhir, urgensi, kepentingan, nik_pj } = body;

		if (!tanggal_awal || !tanggal_akhir) {
			return leaveError("Tanggal awal dan akhir wajib diisi");
		}
		if (!urgensi) {
			return leaveError("Urgensi wajib dipilih");
		}
		if (!kepentingan) {
			return leaveError("Kepentingan wajib diisi");
		}
		if (!nik_pj) {
			return leaveError("Penanggung jawab wajib dipilih");
		}

		const gqlData = await gqlServer(CREATE_IZIN_MUTATION, {
			input: {
				tanggal_awal: String(tanggal_awal),
				tanggal_akhir: String(tanggal_akhir),
				urgensi: String(urgensi),
				kepentingan: String(kepentingan),
				nik_pj: String(nik_pj),
			},
		});
		const result = gqlData?.createIzin;

		return NextResponse.json({
			status: "success",
			message: result?.message || "Pengajuan izin berhasil disimpan",
			data: {
				no_pengajuan: result?.no_pengajuan,
			},
		});
	} catch (error) {
		return handleLeaveError(
			error,
			"[API] Error saving izin",
			"Gagal menyimpan pengajuan izin"
		);
	}
}

/**
 * @route DELETE /api/izin
 * @description Menghapus pengajuan izin yang belum disetujui
 */
export async function DELETE(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const noPengajuan = searchParams.get("no_pengajuan");
		if (!noPengajuan) {
			return leaveError("No pengajuan tidak ditemukan");
		}

		const gqlData = await gqlServer(DELETE_IZIN_MUTATION, {
			no_pengajuan: noPengajuan,
		});

		return NextResponse.json({
			status: "success",
			message: gqlData?.deleteIzin?.message || "Pengajuan izin berhasil dihapus",
		});
	} catch (error) {
		return handleLeaveError(
			error,
			"[API] Error deleting izin",
			"Gagal menghapus pengajuan izin"
		);
	}
}
