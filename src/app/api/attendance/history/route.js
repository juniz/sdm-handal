import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import { handleErrorJson } from "@/lib/absensi-proxy";

const ATTENDANCE_HISTORY_QUERY = `
	query AttendanceHistory {
		attendanceHistory {
			id
			shift
			jam_datang
			jam_pulang
			status
			keterlambatan
			durasi
			photo
			nama
			nik
			departemen
			jnj_jabatan
		}
	}
`;

export async function GET() {
	try {
		await requireAuthToken();

		const data = await gqlServer(ATTENDANCE_HISTORY_QUERY);

		return NextResponse.json({
			status: 200,
			message: "Data presensi berhasil diambil",
			data: data?.attendanceHistory || [],
		});
	} catch (error) {
		return handleErrorJson(
			error,
			"Error fetching attendance history",
			"Terjadi kesalahan saat mengambil data presensi"
		);
	}
}
