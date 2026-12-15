import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handlePenilaianError,
	parseJsonBody,
	penilaianError,
	toInt,
} from "@/lib/penilaian-proxy";

const HARIAN_FIELDS = `
	id pegawai_id tanggal shift_jadwal sumber_absensi nilai_kondisi
	skor_kegiatan skor_absensi skor_total status catatan_supervisor
	alasan_terlambat is_tambahan ref_cuti_no ref_izin_no
`;

const HARIAN_BULAN_QUERY = `
	query GetPenilaianHarianBulan($pegawaiId: Int, $bulan: Int!, $tahun: Int!) {
		penilaianHarianBulan(pegawaiId: $pegawaiId, bulan: $bulan, tahun: $tahun) {
			${HARIAN_FIELDS}
		}
	}
`;

const HARIAN_TANGGAL_QUERY = `
	query GetPenilaianHarianTanggal($pegawaiId: Int, $tanggal: String!) {
		penilaianHarianTanggal(pegawaiId: $pegawaiId, tanggal: $tanggal) {
			harian {
				${HARIAN_FIELDS}
			}
			kegiatan {
				id
				penilaian_id
				judul_kegiatan
				penjabaran
				prioritas
				status_selesai
				alasan_belum_selesai
				urutan
				selesai_at
			}
			presensi {
				photo
				latitude
				longitude
			}
		}
	}
`;

const CREATE_HARIAN_MUTATION = `
	mutation CreatePenilaianHarian($input: CreatePenilaianHarianInput!) {
		createPenilaianHarian(input: $input) {
			message
			data {
				${HARIAN_FIELDS}
			}
		}
	}
`;

export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const rawPegawaiId = searchParams.get("pegawai_id");
		const pegawaiId = rawPegawaiId ? toInt(rawPegawaiId) : undefined;
		if (rawPegawaiId && pegawaiId === undefined) {
			return penilaianError("Parameter pegawai_id tidak valid");
		}

		const tanggal = searchParams.get("tanggal");
		const rawBulan = searchParams.get("bulan");
		const rawTahun = searchParams.get("tahun");

		if (!tanggal && (!rawBulan || !rawTahun)) {
			return penilaianError("Tanggal atau (Bulan dan Tahun) diperlukan");
		}

		if (rawBulan && rawTahun) {
			const bulan = toInt(rawBulan);
			const tahun = toInt(rawTahun);
			if (bulan === undefined || tahun === undefined) {
				return penilaianError("Parameter bulan dan tahun harus berupa angka");
			}

			const data = await gqlServer(HARIAN_BULAN_QUERY, {
				...(pegawaiId !== undefined ? { pegawaiId } : {}),
				bulan,
				tahun,
			});

			return NextResponse.json({
				success: true,
				data: data?.penilaianHarianBulan || [],
			});
		}

		const data = await gqlServer(HARIAN_TANGGAL_QUERY, {
			...(pegawaiId !== undefined ? { pegawaiId } : {}),
			tanggal: String(tanggal),
		});
		const result = data?.penilaianHarianTanggal;

		return NextResponse.json({
			success: true,
			data: result?.harian
				? {
						...result.harian,
						kegiatan: result.kegiatan || [],
						presensi: result.presensi || null,
					}
				: null,
		});
	} catch (error) {
		return handlePenilaianError(error, "Error in GET /api/penilaian/harian");
	}
}

export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body) return penilaianError("Payload tidak valid");
		if (!body.tanggal) return penilaianError("Tanggal diperlukan");

		const data = await gqlServer(CREATE_HARIAN_MUTATION, {
			input: { tanggal: String(body.tanggal) },
		});
		const result = data?.createPenilaianHarian;

		return NextResponse.json({
			success: true,
			message: result?.message || "Draft penilaian harian berhasil dibuat",
			data: result?.data || null,
		});
	} catch (error) {
		return handlePenilaianError(error, "Error in POST /api/penilaian/harian");
	}
}
