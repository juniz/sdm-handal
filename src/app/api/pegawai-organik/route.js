import { NextResponse } from "next/server";
import { gqlServer, gqlErrorResponse } from "@/lib/gql-server";

/**
 * @route GET /api/pegawai-organik
 * @description Mengambil daftar pegawai organik (PNS dan POLRI)
 * @returns {Promise<NextResponse>} Response dengan data pegawai yang dikelompokkan
 */
export async function GET() {
	try {
		const data = await gqlServer(`
			query GetPegawaiOrganik {
				pegawaiOrganik {
					pns {
						nik
						nama
						jbtn
						departemen
					}
					polri {
						nik
						nama
						jbtn
						departemen
					}
					kontrak {
						nik
						nama
						jbtn
						departemen
					}
				}
			}
		`);

		const result = data?.pegawaiOrganik;

		return NextResponse.json({
			status: "success",
			data: {
				pns: result?.pns || [],
				polri: result?.polri || [],
				kontrak: result?.kontrak || [],
			},
		});
	} catch (error) {
		if (error?.status !== 401 && error?.status !== 400) {
			console.error("Error fetching pegawai organik:", error?.status || 500);
		}
		return gqlErrorResponse(error, "Gagal mengambil data pegawai organik", {
			unauthorizedBody: {
				status: "error",
				error: "Unauthorized - Token tidak valid",
			},
			badRequestBody: (msg) => ({
				status: "error",
				error: msg,
			}),
			fallbackBody: {
				status: "error",
				error: "Gagal mengambil data pegawai organik",
			},
		});
	}
}
