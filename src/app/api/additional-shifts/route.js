import { NextResponse } from "next/server";
import { gqlServer, gqlErrorResponse } from "@/lib/gql-server";

const DAY_FIELDS = Array.from({ length: 31 }, (_, i) => `h${i + 1}`).join(" ");

export async function GET() {
	try {
		const data = await gqlServer(`
			query GetMyAdditionalShifts {
				myAdditionalShifts {
					id
					tahun
					bulan
					${DAY_FIELDS}
				}
			}
		`);

		return NextResponse.json({
			message: "Data shift tambahan berhasil diambil",
			data: data?.myAdditionalShifts || [],
		});
	} catch (error) {
		if (error?.status !== 401 && error?.status !== 400) {
			console.error("Error fetching additional shifts:", error?.status || 500);
		}
		return gqlErrorResponse(
			error,
			"Terjadi kesalahan saat mengambil data shift tambahan",
			{ unauthorizedBody: { error: "Unauthorized" } }
		);
	}
}
