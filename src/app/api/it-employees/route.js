import { NextResponse } from "next/server";
import { gqlServer } from "@/lib/gql-server";
import { handleRouteError } from "@/lib/pegawai-proxy";

const IT_EMPLOYEES_QUERY = `
	query GetItEmployees {
		itEmployees {
			nik
			nama
			departemenName
			activeTickets
		}
	}
`;

// GET - Ambil daftar pegawai IT
export async function GET() {
	try {
		const data = await gqlServer(IT_EMPLOYEES_QUERY);
		const itEmployees = (data?.itEmployees || []).map((row) => ({
			nik: row.nik,
			nama: row.nama,
			departemen_name: row.departemenName,
			active_tickets: row.activeTickets,
		}));

		return NextResponse.json({
			status: "success",
			data: itEmployees,
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error fetching IT employees",
			"Gagal mengambil data pegawai IT",
			{
				unauthorizedBody: {
					status: "error",
					error: "Unauthorized - Token tidak valid",
				},
				badRequestBody: (msg) => ({ status: "error", error: msg }),
				forbiddenBody: (msg) => ({ status: "error", error: msg }),
				fallbackBody: {
					status: "error",
					error: "Gagal mengambil data pegawai IT",
				},
			}
		);
	}
}
