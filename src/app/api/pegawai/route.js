import { NextResponse } from "next/server";
import { gqlServer } from "@/lib/gql-server";
import { handleRouteError } from "@/lib/pegawai-proxy";

const PEGAWAI_COMBOBOX_QUERY = `
	query GetPegawaiCombobox($depId: String) {
		pegawaiCombobox(depId: $depId) {
			id
			nik
			nama
			departemen
			namaDepartemen
		}
	}
`;

/**
 * @route GET /api/pegawai
 * @description Mengambil daftar pegawai aktif untuk combobox
 * @query dep_id - Filter pegawai berdasarkan departemen (opsional)
 * @returns {Promise<NextResponse>} Response dengan data pegawai
 */
export async function GET(request) {
	try {
		const { searchParams } = new URL(request.url);
		const depId = searchParams.get("dep_id") || undefined;

		const data = await gqlServer(PEGAWAI_COMBOBOX_QUERY, { depId });
		const transformedData = (data?.pegawaiCombobox || []).map((row) => ({
			id: row.id,
			value: row.nik,
			label: row.nama,
			departemen: row.departemen,
			nama_departemen: row.namaDepartemen,
		}));

		return NextResponse.json({
			status: "success",
			message: "Data pegawai berhasil diambil",
			data: transformedData,
		});
	} catch (error) {
		return handleRouteError(
			error,
			"[API] Error fetching pegawai",
			"Gagal mengambil data pegawai",
			{
				unauthorizedBody: { status: "error", message: "Unauthorized" },
				badRequestBody: (msg) => ({ status: "error", message: msg }),
				fallbackBody: { status: "error", message: "Gagal mengambil data pegawai" },
			}
		);
	}
}
