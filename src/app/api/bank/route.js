import { NextResponse } from "next/server";
import { gqlServer, gqlErrorResponse } from "@/lib/gql-server";

// GET - Ambil semua data bank
export async function GET() {
	try {
		const data = await gqlServer(`
			query GetBankList {
				bankList {
					namabank
				}
			}
		`);

		return NextResponse.json({
			status: "success",
			data: data?.bankList || [],
		});
	} catch (error) {
		if (error?.status !== 401 && error?.status !== 400) {
			console.error("Error fetching bank:", error?.status || 500);
		}
		return gqlErrorResponse(error, "Terjadi kesalahan saat mengambil data bank");
	}
}
