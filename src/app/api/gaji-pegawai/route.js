import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import { gajiAdminError, handleGajiAdminError, toInt } from "@/lib/gaji-proxy";

const GAJI_PEGAWAI_LIST_QUERY = `
	query GajiPegawaiList($filter: GajiPegawaiFilterInput) {
		gajiPegawaiList(filter: $filter) {
			data {
				id
				nik
				nama
				periodeBulan
				periodeTahun
				jenis
				gaji
				gajiOriginal
				bpjsKesehatanNominal
				bpjsKetenagakerjaanNominal
				uploadedBy
				uploadedAt
			}
			pagination {
				page
				limit
				total
				totalPages
			}
		}
	}
`;

/**
 * @route GET /api/gaji-pegawai
 * @description Ambil data gaji pegawai dengan pagination, search, dan filter
 */
export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const rawPage = searchParams.get("page");
		const rawLimit = searchParams.get("limit");
		const search = searchParams.get("search") || "";
		const rawBulan = searchParams.get("bulan");
		const rawTahun = searchParams.get("tahun");
		const jenis = searchParams.get("jenis");
		const departemen = searchParams.get("departemen");

		const page = rawPage ? toInt(rawPage) : 1;
		const limit = rawLimit ? toInt(rawLimit) : 10;
		const bulan = rawBulan && rawBulan !== "all" ? toInt(rawBulan) : undefined;
		const tahun = rawTahun && rawTahun !== "all" ? toInt(rawTahun) : undefined;

		if (
			page === undefined ||
			limit === undefined ||
			(rawBulan && rawBulan !== "all" && bulan === undefined) ||
			(rawTahun && rawTahun !== "all" && tahun === undefined)
		) {
			return gajiAdminError("Parameter filter tidak valid");
		}

		const filter = { page, limit };
		if (search) filter.search = search;
		if (bulan !== undefined) filter.bulan = bulan;
		if (tahun !== undefined) filter.tahun = tahun;
		if (jenis && jenis !== "all") filter.jenis = jenis;
		if (departemen && departemen !== "all") filter.departemen = departemen;

		const gqlData = await gqlServer(GAJI_PEGAWAI_LIST_QUERY, { filter });
		const result = gqlData?.gajiPegawaiList || {};

		const formattedData = (result.data || []).map((item) => ({
			id: item.id,
			nik: item.nik,
			nama: item.nama,
			periode_bulan: item.periodeBulan,
			periode_tahun: item.periodeTahun,
			jenis: item.jenis,
			gaji: item.gaji,
			...(item.gajiOriginal != null ? { gaji_original: item.gajiOriginal } : {}),
			...(item.bpjsKesehatanNominal != null
				? { bpjs_kesehatan_nominal: item.bpjsKesehatanNominal }
				: {}),
			...(item.bpjsKetenagakerjaanNominal != null
				? { bpjs_ketenagakerjaan_nominal: item.bpjsKetenagakerjaanNominal }
				: {}),
			uploaded_by: item.uploadedBy ?? null,
			uploaded_at: item.uploadedAt ?? null,
		}));

		return NextResponse.json({
			status: "success",
			data: formattedData,
			pagination: result.pagination || { page, limit, total: 0, totalPages: 0 },
		});
	} catch (error) {
		return handleGajiAdminError(
			error,
			"[API] Error fetching gaji pegawai",
			"Gagal mengambil data gaji pegawai"
		);
	}
}
