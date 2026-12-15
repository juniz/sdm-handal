import { NextResponse } from "next/server";
import { gqlServer } from "@/lib/gql-server";
import { handleRouteError } from "@/lib/pegawai-proxy";

export const dynamic = "force-dynamic";

const RAWAT_INAP_DASHBOARD_QUERY = `
	query RawatInapDashboard {
		rawatInapDashboard {
			patients {
				no_rawat
				no_rkm_medis
				nm_pasien
				kd_kamar
				tgl_masuk
				jam_masuk
				tgl_keluar
				jam_keluar
				diagnosa_awal
				ttl_biaya
				stts_pulang
				kd_pj
				penjab_nama
				status_reg
			}
			hourly_stats {
				hour
				admissions
				discharges
			}
			daily_stats {
				date
				admissions
				discharges
				total_active
			}
			comparison {
				admissions_today
				admissions_yesterday
				discharges_today
				discharges_yesterday
				total_active
			}
			last_updated
		}
	}
`;

const RAWAT_INAP_ERROR_OPTIONS = {
	unauthorizedBody: { error: "Unauthorized" },
	badRequestBody: (msg) => ({ error: msg }),
	forbiddenBody: (msg) => ({ error: msg }),
	fallbackBody: { error: "Failed to fetch dashboard data" },
};

export async function GET() {
	try {
		const gqlData = await gqlServer(RAWAT_INAP_DASHBOARD_QUERY);
		return NextResponse.json(gqlData?.rawatInapDashboard);
	} catch (error) {
		return handleRouteError(
			error,
			"Error fetching rawat inap dashboard data",
			"Failed to fetch dashboard data",
			RAWAT_INAP_ERROR_OPTIONS
		);
	}
}
