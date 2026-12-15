import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	PENGGAJIAN_SETTINGS_GQL_FIELDS,
	gajiAdminError,
	handleGajiAdminError,
	mapPenggajianSettings,
	parseJsonBody,
	toFloat,
} from "@/lib/gaji-proxy";

const TUNJANGAN_RADIOLOGI_QUERY = `
	query TunjanganRadiologiList {
		tunjanganRadiologiList {
			data {
				id
				nik
				nama
				jabatan
				bidang
				departemen
				namaDepartemen
				mulaiKontrak
				tunjangan
			}
			settings {
				${PENGGAJIAN_SETTINGS_GQL_FIELDS}
			}
		}
	}
`;

const SAVE_TUNJANGAN_RADIOLOGI_MUTATION = `
	mutation SaveTunjanganRadiologi($input: SaveTunjanganRadiologiInput!) {
		saveTunjanganRadiologi(input: $input) {
			success
			message
		}
	}
`;

/**
 * @route GET /api/gaji-pegawai/tunjangan-radiologi
 * @description Ambil daftar pegawai aktif unit Radiologi beserta tunjangan khusus dan setting penandatangan
 */
export async function GET() {
	try {
		await requireAuthToken();

		const gqlData = await gqlServer(TUNJANGAN_RADIOLOGI_QUERY);
		const result = gqlData?.tunjanganRadiologiList || {};

		const rows = (result.data || []).map((item) => ({
			id: item.id,
			nik: item.nik,
			nama: item.nama,
			jabatan: item.jabatan ?? null,
			bidang: item.bidang ?? null,
			departemen: item.departemen ?? null,
			nama_departemen: item.namaDepartemen ?? null,
			mulai_kontrak: item.mulaiKontrak ?? null,
			tunjangan: item.tunjangan,
		}));

		return NextResponse.json({
			status: "success",
			data: rows,
			settings: mapPenggajianSettings(result.settings),
		});
	} catch (error) {
		return handleGajiAdminError(
			error,
			"[API] Error fetching tunjangan radiologi",
			"Gagal mengambil data tunjangan radiologi"
		);
	}
}

/**
 * @route POST /api/gaji-pegawai/tunjangan-radiologi
 * @description Simpan atau perbarui nominal tunjangan khusus radiologi per NIK
 */
export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body) {
			return gajiAdminError("Payload tidak valid");
		}

		const nik = body?.nik?.toString().trim();
		const tunjanganVal = toFloat(body?.tunjangan);

		if (!nik) {
			return gajiAdminError("NIK wajib diisi");
		}

		if (tunjanganVal === undefined || tunjanganVal < 0) {
			return gajiAdminError("Nominal tunjangan tidak valid");
		}

		const gqlData = await gqlServer(SAVE_TUNJANGAN_RADIOLOGI_MUTATION, {
			input: { nik, tunjangan: tunjanganVal },
		});

		return NextResponse.json({
			status: "success",
			message:
				gqlData?.saveTunjanganRadiologi?.message ||
				"Tunjangan khusus radiologi berhasil disimpan",
		});
	} catch (error) {
		return handleGajiAdminError(
			error,
			"[API] Error saving tunjangan radiologi",
			"Gagal menyimpan tunjangan radiologi"
		);
	}
}
