import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import { handleRouteError } from "@/lib/pegawai-proxy";

const IT_ASSET_DASHBOARD_QUERY = `
	query ItAssetDashboard {
		itAssetDashboard {
			totalAssets
			available
			borrowed
			maintenance
			broken
			overdueLoans
			warrantyExpiring
		}
	}
`;

const DEFAULT_STATS = {
	totalAssets: 0,
	available: 0,
	borrowed: 0,
	maintenance: 0,
	broken: 0,
	overdueLoans: 0,
	warrantyExpiring: 0,
};

export async function GET() {
	try {
		await requireAuthToken();

		const gqlData = await gqlServer(IT_ASSET_DASHBOARD_QUERY);
		return NextResponse.json(gqlData?.itAssetDashboard || DEFAULT_STATS);
	} catch (error) {
		return handleRouteError(
			error,
			"Dashboard IT Assets API Error",
			"Gagal mengambil statistik dashboard aset IT",
			{
				unauthorizedBody: { error: "Unauthorized" },
				badRequestBody: (msg) => ({ error: msg }),
				forbiddenBody: (msg) => ({ error: msg }),
				notFoundBody: (msg) => ({ error: msg }),
				conflictBody: (msg) => ({ error: msg }),
				fallbackBody: DEFAULT_STATS,
			}
		);
	}
}
