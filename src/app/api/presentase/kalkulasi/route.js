import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handlePresentaseError,
	parseJsonBody,
	presentaseError,
	toFloat,
} from "@/lib/penilaian-proxy";

const RINGKASAN_QUERY = `
	query {
		presentaseRingkasan {
			summary {
				total_kategori_pct
				jumlah_kategori
				jumlah_unit
				jumlah_pegawai_aktif
			}
			kategori {
				id_kategori
				nama_kategori
				presentase_dari_total
				total_unit_pct
				jumlah_unit
				jumlah_pegawai
			}
		}
	}
`;

const KALKULASI_QUERY = `
	query PresentaseKalkulasi($input: KalkulasiPresentaseInput!) {
		presentaseKalkulasi(input: $input) {
			data {
				id_kategori
				nama_kategori
				presentase
				nominal
				units {
					id_unit
					dep_id
					nama_departemen
					presentase
					nominal
					pegawai {
						id_alokasi
						id_pegawai
						nik
						nama
						presentase
						presentase_remunerasi_aktual
						nominal_full
						nominal
					}
				}
			}
			summary {
				total_jasa
				tanggal_kalkulasi
				total_distribusi
				sisa_belum_terdistribusi
				jumlah_kategori
				jumlah_pegawai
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

		const data = await gqlServer(KALKULASI_QUERY, {
			input: {
				total_jasa: totalJasa,
				tanggal: body.tanggal || null,
				abaikan_threshold: Boolean(body.abaikan_threshold),
			},
		});
		const result = data?.presentaseKalkulasi || {};

		return NextResponse.json({
			status: "success",
			data: result.data || [],
			summary: result.summary,
		});
	} catch (error) {
		return handlePresentaseError(
			error,
			"Error calculating distribusi",
			"Terjadi kesalahan saat kalkulasi distribusi"
		);
	}
}

export async function GET() {
	try {
		await requireAuthToken();

		const data = await gqlServer(RINGKASAN_QUERY);
		const result = data?.presentaseRingkasan || {};

		return NextResponse.json({
			status: "success",
			data: {
				summary: result.summary || {
					total_kategori_pct: 0,
					jumlah_kategori: 0,
					jumlah_unit: 0,
					jumlah_pegawai_aktif: 0,
				},
				kategori: result.kategori || [],
			},
		});
	} catch (error) {
		return handlePresentaseError(
			error,
			"Error fetching summary",
			"Terjadi kesalahan saat mengambil ringkasan"
		);
	}
}
