import { NextResponse } from "next/server";
import { gqlServer } from "@/lib/gql-server";
import { handleRouteError } from "@/lib/pegawai-proxy";

export const dynamic = "force-dynamic";

const VALID_SHIFTS = new Set(["PAGI", "SIANG", "MALAM"]);

const IGD_DASHBOARD_QUERY = `
	query IgdDashboard($input: IgdDashboardInput) {
		igdDashboard(input: $input) {
			summary {
				total_visits
				served_patients
				critical_patients
				avg_wait_time
				bed_occupancy {
					total
					occupied
				}
				patient_satisfaction {
					score
					respondents
				}
			}
			hourly_trend {
				hour
				total
			}
			daily_trend {
				date
				total
			}
			top_diagnoses {
				diagnosis
				total
			}
			patient_status {
				status
				total
			}
			last_updated
		}
	}
`;

const IGD_ERROR_OPTIONS = {
	unauthorizedBody: { error: "Unauthorized" },
	badRequestBody: (msg) => ({ error: msg }),
	forbiddenBody: (msg) => ({ error: msg }),
	fallbackBody: { error: "Failed to fetch IGD data" },
};

export async function GET(request) {
	try {
		const { searchParams } = new URL(request.url);
		const date = searchParams.get("date")?.trim();
		const rawShift = searchParams.get("shift")?.trim().toUpperCase();
		const shift = rawShift && VALID_SHIFTS.has(rawShift) ? rawShift : undefined;

		const input = {
			...(date ? { date } : {}),
			...(shift ? { shift } : {}),
		};

		const gqlData = await gqlServer(
			IGD_DASHBOARD_QUERY,
			Object.keys(input).length > 0 ? { input } : {}
		);

		return NextResponse.json(gqlData?.igdDashboard);
	} catch (error) {
		return handleRouteError(
			error,
			"Error fetching IGD data",
			"Failed to fetch IGD data",
			IGD_ERROR_OPTIONS
		);
	}
}
