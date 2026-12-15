import { NextResponse } from "next/server";
import { gqlServer, gqlErrorResponse, requireAuthToken } from "@/lib/gql-server";

const SCHEDULE_TABLE_MAP = {
	jadwal_pegawai: "JADWAL_PEGAWAI",
	jadwal_tambahan: "JADWAL_TAMBAHAN",
};

const DAY_FIELDS = Array.from({ length: 31 }, (_, i) => `h${i + 1}`).join(" ");

export async function POST(request) {
	try {
		await requireAuthToken();

		let body;
		try {
			body = await request.json();
		} catch {
			return NextResponse.json(
				{ message: "Payload tidak valid" },
				{ status: 400 }
			);
		}

		const { date, shift, table: tableParam = "jadwal_pegawai" } = body || {};
		const table = SCHEDULE_TABLE_MAP[tableParam];
		if (!table) {
			return NextResponse.json(
				{ message: "Tabel jadwal tidak valid" },
				{ status: 400 }
			);
		}

		if (!date || typeof date !== "string") {
			return NextResponse.json(
				{ message: "Tanggal tidak valid" },
				{ status: 400 }
			);
		}

		const data = await gqlServer(
			`
				mutation SaveMySchedule($input: SaveScheduleInput!) {
					saveMySchedule(input: $input)
				}
			`,
			{
				input: {
					date,
					shift: shift != null ? String(shift) : null,
					table,
				},
			}
		);

		return NextResponse.json({
			message: "Jadwal berhasil disimpan",
			data: data?.saveMySchedule ?? true,
		});
	} catch (error) {
		if (error?.status !== 401 && error?.status !== 400) {
			console.error("Error saving schedule:", error?.status || 500);
		}
		return gqlErrorResponse(
			error,
			"Terjadi kesalahan saat menyimpan jadwal",
			{ unauthorizedBody: { error: "Unauthorized" } }
		);
	}
}

export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const tahun = searchParams.get("tahun");
		const bulan = searchParams.get("bulan");
		const tableParam = searchParams.get("table") || "jadwal_pegawai";

		const table = SCHEDULE_TABLE_MAP[tableParam];
		if (!table) {
			return NextResponse.json(
				{ message: "Tabel jadwal tidak valid" },
				{ status: 400 }
			);
		}

		if (!tahun || !bulan) {
			return NextResponse.json(
				{ message: "Parameter tahun dan bulan diperlukan" },
				{ status: 400 }
			);
		}

		const data = await gqlServer(
			`
				query GetMySchedule($tahun: String!, $bulan: String!, $table: ScheduleTable!) {
					mySchedule(tahun: $tahun, bulan: $bulan, table: $table) {
						id
						tahun
						bulan
						${DAY_FIELDS}
					}
				}
			`,
			{ tahun, bulan, table }
		);

		return NextResponse.json({
			message: "Data jadwal berhasil diambil",
			data: data?.mySchedule || {},
		});
	} catch (error) {
		if (error?.status !== 401 && error?.status !== 400) {
			console.error("Error fetching schedule:", error?.status || 500);
		}
		return gqlErrorResponse(
			error,
			"Terjadi kesalahan saat mengambil jadwal",
			{ unauthorizedBody: { error: "Unauthorized" } }
		);
	}
}
