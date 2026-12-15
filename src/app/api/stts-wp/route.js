import { NextResponse } from "next/server";
import { gqlServer, gqlErrorResponse } from "@/lib/gql-server";

// GET - Ambil semua data status wajib pajak
export async function GET() {
	try {
		const data = await gqlServer(`
			query GetSttsWpList {
				sttsWpList {
					stts
					ktg
				}
			}
		`);

		return NextResponse.json({
			status: "success",
			data: data?.sttsWpList || [],
		});
	} catch (error) {
		if (error?.status !== 401 && error?.status !== 400) {
			console.error("Error fetching stts_wp:", error?.status || 500);
		}
		return gqlErrorResponse(error, "Terjadi kesalahan saat mengambil data status wajib pajak");
	}
}
