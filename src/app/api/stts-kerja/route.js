import { NextResponse } from "next/server";
import { gqlServer, gqlErrorResponse } from "@/lib/gql-server";

// GET - Ambil semua data status kerja
export async function GET() {
	try {
		const data = await gqlServer(`
			query GetSttsKerjaList {
				sttsKerjaList {
					stts
					ktg
					indek
					hakcuti
				}
			}
		`);

		return NextResponse.json({
			status: "success",
			data: data?.sttsKerjaList || [],
		});
	} catch (error) {
		if (error?.status !== 401 && error?.status !== 400) {
			console.error("Error fetching stts_kerja:", error?.status || 500);
		}
		return gqlErrorResponse(error, "Terjadi kesalahan saat mengambil data status kerja");
	}
}
