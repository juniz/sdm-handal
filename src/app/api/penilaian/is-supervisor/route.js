import { NextResponse } from "next/server";
import { gqlErrorResponse, gqlServer, requireAuthToken } from "@/lib/gql-server";

const IS_SUPERVISOR_QUERY = `
	query {
		penilaianIsSupervisor
	}
`;

export async function GET() {
	try {
		await requireAuthToken();
		const data = await gqlServer(IS_SUPERVISOR_QUERY);

		return NextResponse.json({
			success: true,
			isSupervisor: Boolean(data?.penilaianIsSupervisor),
		});
	} catch (error) {
		if (![400, 401, 403, 404, 409].includes(error?.status)) {
			console.error("Error in GET /api/penilaian/is-supervisor:", error?.status || 500);
		}
		return gqlErrorResponse(error, "Internal Server Error", {
			unauthorizedBody: { isSupervisor: false },
			fallbackBody: { isSupervisor: false, error: "Internal Server Error" },
		});
	}
}
