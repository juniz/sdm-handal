import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import { handleErrorJson, toInt } from "@/lib/absensi-proxy";

const MONTHLY_ATTENDANCE_REPORT_QUERY = `
	query MonthlyAttendanceReport($filter: MonthlyAttendanceReportFilterInput) {
		monthlyAttendanceReport(filter: $filter) {
			attendance {
				ranking
				pegawai_id
				nik
				nama
				jnj_jabatan
				departemen_id
				departemen_nama
				total_presensi
				tepat_waktu
				terlambat
				terlambat_toleransi
				terlambat_1
				terlambat_2
				jumlah_jadwal_masuk
				tidak_presensi
				persentase_tepat_waktu
				persentase_terlambat
				persentase_kehadiran
				skor_kinerja
			}
			summary {
				total_pegawai
				total_presensi_bulan
				total_tepat_waktu
				total_terlambat
				total_jadwal_masuk
				total_pegawai_berjadwal
				total_pegawai_tidak_presensi
				rata_rata_skor
			}
			topPerformers {
				nama
				nik
				departemen_nama
				tepat_waktu
				jumlah_jadwal_masuk
				skor_kinerja
			}
			worstPerformers {
				ranking
				pegawai_id
				nik
				nama
				jnj_jabatan
				departemen_id
				departemen_nama
				total_presensi
				tepat_waktu
				total_terlambat
				terlambat_toleransi
				terlambat_1
				terlambat_2
				jumlah_jadwal_masuk
				tidak_presensi
				persentase_tepat_waktu
				persentase_terlambat
				persentase_kehadiran
				skor_kinerja
			}
			departments {
				dep_id
				nama
			}
			pagination {
				total
				limit
				offset
				hasMore
			}
			worstPagination {
				total
				limit
				offset
				hasMore
			}
			filters {
				month
				department
				search
			}
		}
	}
`;

export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const month = searchParams.get("month") || undefined;
		const department = searchParams.get("department") || "ALL";
		const search = searchParams.get("search") || "";
		const rawLimit = searchParams.get("limit");
		const rawOffset = searchParams.get("offset");
		const rawWorstLimit = searchParams.get("worst_limit");
		const rawWorstOffset = searchParams.get("worst_offset");

		const limit = rawLimit ? toInt(rawLimit) : 50;
		const offset = rawOffset ? toInt(rawOffset) : 0;
		const worst_limit = rawWorstLimit ? toInt(rawWorstLimit) : 10;
		const worst_offset = rawWorstOffset ? toInt(rawWorstOffset) : 0;

		if (
			limit === undefined ||
			offset === undefined ||
			worst_limit === undefined ||
			worst_offset === undefined
		) {
			return NextResponse.json(
				{ error: "Parameter paginasi tidak valid" },
				{ status: 400 }
			);
		}

		const filter = {
			...(month ? { month } : {}),
			department,
			search,
			limit,
			offset,
			worst_limit,
			worst_offset,
		};

		const gqlData = await gqlServer(MONTHLY_ATTENDANCE_REPORT_QUERY, { filter });

		return NextResponse.json({
			status: "success",
			data: gqlData?.monthlyAttendanceReport,
		});
	} catch (error) {
		return handleErrorJson(
			error,
			"Error fetching monthly attendance report",
			"Gagal mengambil data laporan presensi bulanan"
		);
	}
}
