import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	PENGGAJIAN_SETTINGS_GQL_FIELDS,
	gajiAdminError,
	handleGajiAdminError,
	mapPenggajianSettings,
	parseJsonBody,
} from "@/lib/gaji-proxy";

const PENGGAJIAN_SETTINGS_QUERY = `
	query PenggajianSettings {
		penggajianSettings {
			${PENGGAJIAN_SETTINGS_GQL_FIELDS}
		}
	}
`;

const SAVE_PENGGAJIAN_SETTINGS_MUTATION = `
	mutation SavePenggajianSettings($input: SavePenggajianSettingsInput!) {
		savePenggajianSettings(input: $input)
	}
`;

/**
 * @route GET /api/penggajian-settings
 * @description Ambil data pengaturan penggajian terbaru
 */
export async function GET() {
	try {
		await requireAuthToken();

		const gqlData = await gqlServer(PENGGAJIAN_SETTINGS_QUERY);

		return NextResponse.json({
			status: "success",
			data: mapPenggajianSettings(gqlData?.penggajianSettings),
		});
	} catch (error) {
		return handleGajiAdminError(
			error,
			"[API] Error fetching penggajian settings",
			"Gagal mengambil data pengaturan"
		);
	}
}

/**
 * @route POST /api/penggajian-settings
 * @description Simpan atau perbarui data pengaturan penggajian
 */
export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body) {
			return gajiAdminError("Payload tidak valid");
		}

		const {
			karumkit_nama,
			karumkit_pangkat,
			karumkit_nip,
			bendahara_nama,
			bendahara_pangkat,
			bendahara_nip,
		} = body;

		if (!karumkit_nama || !bendahara_nama) {
			return gajiAdminError("Nama Karumkit dan Bendahara wajib diisi");
		}

		await gqlServer(SAVE_PENGGAJIAN_SETTINGS_MUTATION, {
			input: {
				karumkitNama: String(karumkit_nama),
				karumkitPangkat: karumkit_pangkat ?? undefined,
				karumkitNip: karumkit_nip ?? undefined,
				bendaharaNama: String(bendahara_nama),
				bendaharaPangkat: bendahara_pangkat ?? undefined,
				bendaharaNip: bendahara_nip ?? undefined,
			},
		});

		return NextResponse.json({
			status: "success",
			message: "Pengaturan berhasil diperbarui",
		});
	} catch (error) {
		return handleGajiAdminError(
			error,
			"[API] Error updating penggajian settings",
			"Gagal memperbarui pengaturan"
		);
	}
}
