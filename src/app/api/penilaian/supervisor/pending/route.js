import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import { handlePenilaianError } from "@/lib/penilaian-proxy";

const PENDING_QUERY = `
	query {
		supervisorPendingPenilaian {
			id
			tanggal
			skor_total
			skor_kegiatan
			skor_absensi
			shift_jadwal
			nilai_kondisi
			sumber_absensi
			status
			pegawai_id
			nik
			nama
			departemen
		}
	}
`;

export async function GET() {
	try {
		await requireAuthToken();
		const data = await gqlServer(PENDING_QUERY);

		return NextResponse.json({
			success: true,
			data: data?.supervisorPendingPenilaian || [],
		});
	} catch (error) {
		return handlePenilaianError(
			error,
			"Error in GET /api/penilaian/supervisor/pending"
		);
	}
}
