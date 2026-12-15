import { NextResponse } from "next/server";
import { gqlServer } from "@/lib/gql-server";
import { handleRouteError } from "@/lib/pegawai-proxy";

const SECURITY_STATS_QUERY = `
	query SecurityStats($date: String) {
		securityStats(date: $date) {
			success
			data {
				tanggal
				total_aktivitas
				total_checkin
				total_checkout
				high_risk
				medium_risk
				low_risk
				avg_confidence
				min_confidence
				max_confidence
				avg_gps_accuracy
				unique_employees
				weekly_trend {
					tanggal
					total_aktivitas
					high_risk
					avg_confidence
				}
				top_risk_locations {
					lat
					lng
					frequency
					high_risk_count
					avg_confidence
				}
				hourly_distribution {
					hour
					count
					high_risk_count
				}
			}
		}
	}
`;

const SECURITY_ERROR_OPTIONS = {
	unauthorizedBody: { error: "Unauthorized" },
	forbiddenBody: (msg) => ({ error: msg }),
};

export async function GET(request) {
	try {
		const { searchParams } = new URL(request.url);
		const date = searchParams.get("date")?.trim();

		const gqlData = await gqlServer(
			SECURITY_STATS_QUERY,
			date ? { date } : {}
		);
		const result = gqlData?.securityStats;

		return NextResponse.json({
			success: Boolean(result?.success ?? true),
			data: result?.data || null,
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error fetching security stats",
			"Terjadi kesalahan saat mengambil statistik keamanan",
			SECURITY_ERROR_OPTIONS
		);
	}
}
