import { NextResponse } from "next/server";
import { gqlServer, gqlErrorResponse } from "@/lib/gql-server";

export async function GET() {
	try {
		const data = await gqlServer(`
			query GetMyShifts {
				myShifts {
					noId
					depId
					shift
					jamMasuk
					jamPulang
				}
			}
		`);

		const shifts = (data?.myShifts || []).map((item) => ({
			no_id: item.noId,
			dep_id: item.depId,
			shift: item.shift,
			jam_masuk: item.jamMasuk,
			jam_pulang: item.jamPulang,
		}));

		return NextResponse.json({
			message: "Data shift berhasil diambil",
			data: shifts,
		});
	} catch (error) {
		if (error?.status !== 401 && error?.status !== 400) {
			console.error("Error fetching shifts:", error?.status || 500);
		}
		return gqlErrorResponse(
			error,
			"Terjadi kesalahan saat mengambil data shift",
			{ unauthorizedBody: { error: "Unauthorized" } }
		);
	}
}
