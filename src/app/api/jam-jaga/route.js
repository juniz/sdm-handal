import { NextResponse } from "next/server";
import { gqlServer, gqlErrorResponse, requireAuthToken } from "@/lib/gql-server";

// GET - Ambil data shift dari jam_jaga berdasarkan departemen
export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const departemen = searchParams.get("departemen");

		if (!departemen) {
			return NextResponse.json(
				{ message: "Parameter departemen diperlukan" },
				{ status: 400 }
			);
		}

		const data = await gqlServer(
			`
				query GetJamJagaShifts($departemen: String!) {
					jamJagaShifts(departemen: $departemen) {
						shift
					}
				}
			`,
			{ departemen }
		);

		return NextResponse.json({
			status: 200,
			message: "Data shift berhasil diambil",
			data: data?.jamJagaShifts || [],
		});
	} catch (error) {
		if (error?.status !== 401 && error?.status !== 400) {
			console.error("Error fetching shift data:", error?.status || 500);
		}
		return gqlErrorResponse(
			error,
			"Terjadi kesalahan saat mengambil data shift",
			{ unauthorizedBody: { error: "Unauthorized" } }
		);
	}
}
