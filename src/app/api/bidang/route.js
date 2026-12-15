import { NextResponse } from "next/server";
import { gqlServer, gqlErrorResponse } from "@/lib/gql-server";

// GET - Ambil semua data bidang
export async function GET() {
	try {
		const data = await gqlServer(`
			query GetBidangList {
				bidangList {
					nama
				}
			}
		`);

		return NextResponse.json({
			status: "success",
			data: data?.bidangList || [],
		});
	} catch (error) {
		if (error?.status !== 401 && error?.status !== 400) {
			console.error("Error fetching bidang:", error?.status || 500);
		}
		return gqlErrorResponse(error, "Terjadi kesalahan saat mengambil data bidang");
	}
}
