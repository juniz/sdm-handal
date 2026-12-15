import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	PENGGAJIAN_SETTINGS_GQL_FIELDS,
	gajiAdminError,
	handleGajiAdminError,
	mapPenggajianSettings,
	toInt,
} from "@/lib/gaji-proxy";

const GAJI_PEGAWAI_PRINT_QUERY = `
	query GajiPegawaiPrint($filter: GajiPegawaiPrintInput!) {
		gajiPegawaiPrint(filter: $filter) {
			data {
				id
				nik
				nama
				jabatan
				mulaiKontrak
				gaji
				periodeBulan
				periodeTahun
				jenis
				tandaTangan
				signedAt
				kategoriId
				kategoriJenis
				kategoriUrutan
				bpjsKesehatan
				bpjsKetenagakerjaan
			}
			settings {
				${PENGGAJIAN_SETTINGS_GQL_FIELDS}
			}
			summary {
				totalRecords
				totalGaji
				periode {
					bulan
					tahun
				}
				jenis
			}
		}
	}
`;

/**
 * @route GET /api/gaji-pegawai/print
 * @description Ambil data gaji untuk print dengan tanda tangan dari gaji_validasi
 */
export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const rawBulan = searchParams.get("bulan");
		const rawTahun = searchParams.get("tahun");
		const jenis = searchParams.get("jenis") || "Gaji";
		const departemen = searchParams.get("departemen");

		if (!rawBulan || !rawTahun) {
			return gajiAdminError("Parameter bulan dan tahun wajib diisi");
		}

		const bulan = toInt(rawBulan);
		const tahun = toInt(rawTahun);
		if (bulan === undefined || tahun === undefined) {
			return gajiAdminError("Parameter bulan dan tahun wajib diisi");
		}

		const filter = { bulan, tahun, jenis };
		if (departemen && departemen !== "all") {
			filter.departemen = departemen;
		}

		const gqlData = await gqlServer(GAJI_PEGAWAI_PRINT_QUERY, { filter });
		const result = gqlData?.gajiPegawaiPrint || {};

		const data = (result.data || []).map((item) => ({
			id: item.id,
			nik: item.nik,
			nama: item.nama,
			jabatan: item.jabatan ?? null,
			mulai_kontrak: item.mulaiKontrak ?? null,
			gaji: item.gaji,
			periode_bulan: item.periodeBulan,
			periode_tahun: item.periodeTahun,
			jenis: item.jenis,
			tanda_tangan: item.tandaTangan ?? null,
			signed_at: item.signedAt ?? null,
			kategori_id: item.kategoriId ?? null,
			kategori_jenis: item.kategoriJenis ?? null,
			kategori_urutan: item.kategoriUrutan,
			bpjs_kesehatan: item.bpjsKesehatan,
			bpjs_ketenagakerjaan: item.bpjsKetenagakerjaan,
		}));

		return NextResponse.json({
			status: "success",
			data,
			settings: mapPenggajianSettings(result.settings),
			summary: result.summary || {
				totalRecords: data.length,
				totalGaji: 0,
				periode: { bulan, tahun },
				jenis,
			},
		});
	} catch (error) {
		return handleGajiAdminError(
			error,
			"[API] Error fetching gaji print data",
			"Gagal mengambil data gaji untuk print"
		);
	}
}
