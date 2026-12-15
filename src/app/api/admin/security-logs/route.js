import { NextResponse } from "next/server";
import { gqlServer } from "@/lib/gql-server";
import { handleRouteError, toInt } from "@/lib/pegawai-proxy";

const SECURITY_LOGS_QUERY = `
	query SecurityLogs($filter: SecurityLogsFilterInput) {
		securityLogs(filter: $filter) {
			success
			data {
				id
				id_pegawai
				tanggal
				action_type
				confidence_level
				risk_level
				warnings
				gps_accuracy
				latitude
				longitude
				device_info
				created_at
				updated_at
				nama
				departemen
			}
			pagination {
				total
				limit
				offset
				hasMore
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
		const risk = searchParams.get("risk")?.trim().toUpperCase();
		const search = searchParams.get("search")?.trim();
		const limit = toInt(searchParams.get("limit"));
		const offset = toInt(searchParams.get("offset"));
		const page = toInt(searchParams.get("page"));
		const sortOrder = searchParams.get("sortOrder")?.trim().toUpperCase();

		const filter = {
			...(date ? { date } : {}),
			...(risk ? { risk } : {}),
			...(search ? { search } : {}),
			...(limit !== undefined ? { limit } : {}),
			...(offset !== undefined ? { offset } : {}),
			...(page !== undefined ? { page } : {}),
			...(sortOrder ? { sortOrder } : {}),
		};

		const gqlData = await gqlServer(
			SECURITY_LOGS_QUERY,
			Object.keys(filter).length > 0 ? { filter } : {}
		);
		const result = gqlData?.securityLogs;

		return NextResponse.json({
			success: Boolean(result?.success ?? true),
			data: result?.data || [],
			pagination: result?.pagination || {
				total: 0,
				limit: limit ?? 50,
				offset: offset ?? 0,
				hasMore: false,
			},
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error fetching security logs",
			"Terjadi kesalahan saat mengambil data security logs",
			SECURITY_ERROR_OPTIONS
		);
	}
}
