import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import { handleErrorJson, toInt } from "@/lib/absensi-proxy";

const ATTENDANCE_MONITORING_QUERY = `
	query AttendanceMonitoring($filter: AttendanceMonitoringFilterInput) {
		attendanceMonitoring(filter: $filter) {
			attendance {
				attendance_id
				shift
				jam_datang
				jam_pulang
				status
				keterlambatan
				durasi
				photo
				pegawai_id
				nik
				nama
				jnj_jabatan
				departemen_id
				departemen_nama
				jam_masuk
				jam_pulang_standar
				checkout_status
				status_color
				source_table
			}
			statistics {
				total_attendance
				tepat_waktu
				terlambat
				belum_checkout
				sudah_checkout
				total_departments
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
			filters {
				date
				department
				status
				search
			}
		}
	}
`;

export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const date = searchParams.get("date") || undefined;
		const department = searchParams.get("department") || "ALL";
		const status = searchParams.get("status") || "ALL";
		const search = searchParams.get("search") || "";
		const rawLimit = searchParams.get("limit");
		const rawOffset = searchParams.get("offset");
		const limit = rawLimit ? toInt(rawLimit) : 100;
		const offset = rawOffset ? toInt(rawOffset) : 0;

		if (limit === undefined || offset === undefined) {
			return NextResponse.json(
				{ error: "Parameter paginasi tidak valid" },
				{ status: 400 }
			);
		}

		const filter = {
			...(date ? { date } : {}),
			department,
			status,
			search,
			limit,
			offset,
		};

		const gqlData = await gqlServer(ATTENDANCE_MONITORING_QUERY, { filter });

		return NextResponse.json({
			status: "success",
			data: gqlData?.attendanceMonitoring,
		});
	} catch (error) {
		return handleErrorJson(
			error,
			"Error fetching attendance monitoring data",
			"Gagal mengambil data monitoring presensi"
		);
	}
}
