import { NextResponse } from "next/server";
import { gqlServer } from "@/lib/gql-server";
import { handleRouteError, toInt } from "@/lib/pegawai-proxy";

const SUSPICIOUS_EMPLOYEES_QUERY = `
	query SuspiciousEmployees($filter: SuspiciousEmployeesFilterInput) {
		suspiciousEmployees(filter: $filter) {
			success
			data {
				id_pegawai
				nama
				departemen
				total_aktivitas
				high_risk_count
				medium_risk_count
				low_risk_count
				avg_confidence
				min_confidence
				max_confidence
				avg_gps_accuracy
				last_activity
				first_activity
				recent_risk_levels
				activity_dates
				detailed_warnings {
					id_pegawai
					date
					risk_level
					confidence_level
					warnings
					gps_accuracy
					latitude
					longitude
				}
				risk_score
				threat_level
				patterns {
					frequent_high_risk
					consistently_low_confidence
					high_activity_volume
					recent_escalation
				}
			}
			summary {
				total_suspicious
				critical_threat
				high_threat
				medium_threat
				departments_affected
				avg_confidence_all
				total_high_risk_incidents
			}
			query_params {
				days
				min_high_risk
				max_confidence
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
		const days = toInt(searchParams.get("days"));
		const minHighRisk = toInt(searchParams.get("min_high_risk"));
		const maxConfidence = toInt(searchParams.get("max_confidence"));
		const limit = toInt(searchParams.get("limit"));
		const page = toInt(searchParams.get("page"));

		const filter = {
			...(days !== undefined ? { days } : {}),
			...(minHighRisk !== undefined ? { min_high_risk: minHighRisk } : {}),
			...(maxConfidence !== undefined ? { max_confidence: maxConfidence } : {}),
			...(limit !== undefined ? { limit } : {}),
			...(page !== undefined ? { page } : {}),
		};

		const gqlData = await gqlServer(
			SUSPICIOUS_EMPLOYEES_QUERY,
			Object.keys(filter).length > 0 ? { filter } : {}
		);
		const result = gqlData?.suspiciousEmployees;

		return NextResponse.json({
			success: Boolean(result?.success ?? true),
			data: result?.data || [],
			summary: result?.summary || null,
			query_params: result?.query_params || null,
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error fetching suspicious employees",
			"Terjadi kesalahan saat mengambil data pegawai mencurigakan",
			SECURITY_ERROR_OPTIONS
		);
	}
}
