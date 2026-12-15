import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handlePresentaseError,
	parseJsonBody,
	presentaseError,
	toFloat,
} from "@/lib/penilaian-proxy";

const SIMPAN_MUTATION = `
	mutation SimpanPresentaseDistribusi($input: SimpanPresentaseDistribusiInput!) {
		simpanPresentaseDistribusi(input: $input) {
			message
			summary {
				periode_tahun
				periode_bulan
				jumlah_disimpan
				total_nilai
			}
		}
	}
`;

export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body) return presentaseError("Payload tidak valid");

		const totalJasa = toFloat(body.total_jasa);
		if (!totalJasa || totalJasa <= 0) {
			return presentaseError("Total jasa harus diisi dan lebih dari 0");
		}
		if (!body.tanggal) {
			return presentaseError("Tanggal harus diisi");
		}

		const data = await gqlServer(SIMPAN_MUTATION, {
			input: {
				total_jasa: totalJasa,
				tanggal: String(body.tanggal),
				abaikan_threshold: Boolean(body.abaikan_threshold),
			},
		});
		const result = data?.simpanPresentaseDistribusi || {};

		return NextResponse.json({
			status: "success",
			message: result.message,
			summary: result.summary,
		});
	} catch (error) {
		return handlePresentaseError(
			error,
			"Error saving salary distribution",
			"Terjadi kesalahan saat menyimpan data gaji"
		);
	}
}
