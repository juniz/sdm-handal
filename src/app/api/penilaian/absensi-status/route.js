import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handlePenilaianError,
	penilaianError,
	toInt,
} from "@/lib/penilaian-proxy";

const ABSENSI_STATUS_QUERY = `
	query GetPenilaianAbsensiStatus($pegawaiId: Int, $tanggal: String!) {
		penilaianAbsensiStatus(pegawaiId: $pegawaiId, tanggal: $tanggal) {
			sumber
			nilai_kondisi
			skor_absensi
			ref_no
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
		if (!tanggal) {
			return penilaianError("Tanggal diperlukan");
		}

		const data = await gqlServer(ABSENSI_STATUS_QUERY, {
			...(pegawaiId !== undefined ? { pegawaiId } : {}),
			tanggal,
		});
		const res = data?.penilaianAbsensiStatus || {};

		return NextResponse.json({
			success: true,
			sumber: res.sumber,
			nilai_kondisi: res.nilai_kondisi,
			skor_absensi: res.skor_absensi,
			ref_no: res.ref_no ?? null,
		});
	} catch (error) {
		return handlePenilaianError(
			error,
			"Error in GET /api/penilaian/absensi-status"
		);
	}
}
