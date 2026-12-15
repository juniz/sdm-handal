import { NextResponse } from "next/server";
import { gqlServer } from "@/lib/gql-server";
import { handleRouteError } from "@/lib/pegawai-proxy";

export const dynamic = "force-dynamic";

const RAWAT_JALAN_DASHBOARD_QUERY = `
	query RawatJalanDashboard($input: RawatJalanDashboardInput) {
		rawatJalanDashboard(input: $input) {
			all_poli {
				kd_poli
				nm_poli
			}
			summary {
				total_visits
				served_patients
				cancelled_patients
				total_revenue
			}
			trend {
				date
				total
			}
			top_poli {
				nm_poli
				total
			}
			top_doctors {
				nm_dokter
				total
			}
			patient_type {
				stts_daftar
				total
			}
			guarantor {
				penjamin
				total
			}
			last_updated
		}
	}
`;

const RAWAT_JALAN_ERROR_OPTIONS = {
	unauthorizedBody: { error: "Unauthorized" },
	badRequestBody: (msg) => ({ error: msg }),
	forbiddenBody: (msg) => ({ error: msg }),
	fallbackBody: { error: "Failed to fetch data" },
};

export async function GET(request) {
	try {
		const { searchParams } = new URL(request.url);
		const poli = searchParams
			.getAll("poli")
			.flatMap((value) => value.split(","))
			.map((value) => value.trim())
			.filter(Boolean);

		const gqlData = await gqlServer(
			RAWAT_JALAN_DASHBOARD_QUERY,
			poli.length > 0 ? { input: { poli } } : {}
		);

		return NextResponse.json(gqlData?.rawatJalanDashboard);
	} catch (error) {
		return handleRouteError(
			error,
			"Error fetching rawat jalan data",
			"Failed to fetch data",
			RAWAT_JALAN_ERROR_OPTIONS
		);
	}
}
