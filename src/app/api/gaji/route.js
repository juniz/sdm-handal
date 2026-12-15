import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import { handleGajiError, toInt } from "@/lib/gaji-proxy";

const MY_GAJI_LIST_QUERY = `
	query MyGajiList($filter: MyGajiFilterInput) {
		myGajiList(filter: $filter) {
			id
			nik
			nama
			jbtn
			departemen
			departemenName
			periodeTahun
			periodeBulan
			jenis
			gaji
			gajiOriginal
			bpjsKesehatan
			bpjsKetenagakerjaan
			bpjsKesehatanNominal
			bpjsKetenagakerjaanNominal
			tandaTangan
			uploadedBy
			uploadedAt
			createdAt
			updatedAt
		}
	}
`;

// GET - Ambil data gaji
export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const rawTahun = searchParams.get("periode_tahun");
		const rawBulan = searchParams.get("periode_bulan");
		const search = searchParams.get("search");

		const periodeTahun = rawTahun ? toInt(rawTahun) : undefined;
		const periodeBulan = rawBulan ? toInt(rawBulan) : undefined;

		if ((rawTahun && periodeTahun === undefined) || (rawBulan && periodeBulan === undefined)) {
			return NextResponse.json(
				{ message: "Parameter periode tidak valid" },
				{ status: 400 }
			);
		}

		const filter = {};
		if (periodeTahun !== undefined) filter.periodeTahun = periodeTahun;
		if (periodeBulan !== undefined) filter.periodeBulan = periodeBulan;
		if (search) filter.search = search;

		const data = await gqlServer(MY_GAJI_LIST_QUERY, {
			filter: Object.keys(filter).length > 0 ? filter : undefined,
		});

		const formattedGajiData = (data?.myGajiList || []).map((item) => ({
			id: item.id,
			nik: item.nik,
			nama: item.nama ?? null,
			jbtn: item.jbtn ?? null,
			departemen: item.departemen ?? null,
			departemen_name: item.departemenName ?? null,
			periode_tahun: item.periodeTahun,
			periode_bulan: item.periodeBulan,
			jenis: item.jenis,
			gaji: item.gaji,
			...(item.gajiOriginal != null ? { gaji_original: item.gajiOriginal } : {}),
			bpjs_kesehatan: item.bpjsKesehatan,
			bpjs_ketenagakerjaan: item.bpjsKetenagakerjaan,
			bpjs_kesehatan_nominal: item.bpjsKesehatanNominal,
			bpjs_ketenagakerjaan_nominal: item.bpjsKetenagakerjaanNominal,
			tanda_tangan: item.tandaTangan ?? null,
			uploaded_by: item.uploadedBy ?? null,
			uploaded_at: item.uploadedAt ?? null,
			created_at: item.createdAt ?? null,
			updated_at: item.updatedAt ?? null,
		}));

		return NextResponse.json({
			status: 200,
			message: "Data gaji berhasil diambil",
			data: formattedGajiData,
		});
	} catch (error) {
		return handleGajiError(
			error,
			"Error fetching gaji",
			"Terjadi kesalahan saat mengambil data gaji"
		);
	}
}
