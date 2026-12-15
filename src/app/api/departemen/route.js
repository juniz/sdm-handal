import { NextResponse } from "next/server";
import { gqlServer, gqlErrorResponse } from "@/lib/gql-server";

// GET - Ambil semua data departemen
export async function GET() {
	try {
		const data = await gqlServer(`
			query GetDepartemenList {
				departemenList {
					depId
					nama
				}
			}
		`);

		const rows = (data?.departemenList || []).map((item) => ({
			dep_id: item.depId,
			nama: item.nama,
		}));

		return NextResponse.json({
			status: "success",
			data: rows,
		});
	} catch (error) {
		if (error?.status !== 401 && error?.status !== 400) {
			console.error("Error fetching departemen:", error?.status || 500);
		}
		return gqlErrorResponse(error, "Terjadi kesalahan saat mengambil data departemen");
	}
}

