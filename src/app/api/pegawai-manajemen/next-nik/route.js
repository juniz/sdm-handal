import { NextResponse } from "next/server";
import { gqlServer } from "@/lib/gql-server";
import { handleRouteError } from "@/lib/pegawai-proxy";

const NEXT_NIK_QUERY = `
	query GetPegawaiManajemenNextNik {
		pegawaiManajemenNextNik {
			nextNik
		}
	}
`;

export async function GET() {
	try {
		const data = await gqlServer(NEXT_NIK_QUERY);
		const nextNik = data?.pegawaiManajemenNextNik?.nextNik ?? "TKK0000001";

		return NextResponse.json({
			status: "success",
			data: { nextNik },
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error generating next NIK",
			"Terjadi kesalahan saat meng-generate NIK"
		);
	}
}
