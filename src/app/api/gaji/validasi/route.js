import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import { handleGajiError, parseJsonBody, toInt } from "@/lib/gaji-proxy";

const MY_GAJI_VALIDASI_QUERY = `
	query MyGajiValidasiList($periodeTahun: Int, $periodeBulan: Int) {
		myGajiValidasiList(periodeTahun: $periodeTahun, periodeBulan: $periodeBulan) {
			id
			nik
			namaPegawai
			periodeTahun
			periodeBulan
			jenis
			nominal
			gajiOriginal
			isValidated
			validasiId
			tandaTangan
			catatan
			signedAt
			jbtn
			departemen
			departemenName
			status
			validatedBy
			validatedAt
		}
	}
`;

const SIGN_GAJI_MUTATION = `
	mutation SignGaji($input: SignGajiInput!) {
		signGaji(input: $input)
	}
`;

// GET - Ambil data validasi gaji
export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const rawTahun = searchParams.get("periode_tahun");
		const rawBulan = searchParams.get("periode_bulan");
		const nik = searchParams.get("nik");

		const periodeTahun = rawTahun ? toInt(rawTahun) : undefined;
		const periodeBulan = rawBulan ? toInt(rawBulan) : undefined;

		if ((rawTahun && periodeTahun === undefined) || (rawBulan && periodeBulan === undefined)) {
			return NextResponse.json(
				{ message: "Parameter periode tidak valid" },
				{ status: 400 }
			);
		}

		const gqlData = await gqlServer(MY_GAJI_VALIDASI_QUERY, {
			...(periodeTahun !== undefined ? { periodeTahun } : {}),
			...(periodeBulan !== undefined ? { periodeBulan } : {}),
		});

		const rows = (gqlData?.myGajiValidasiList || [])
			.filter((item) => item.isValidated || item.validasiId != null)
			.filter((item) => !nik || item.nik === nik)
			.map((item) => ({
				id: item.validasiId,
				gaji_id: item.id,
				nik: item.nik,
				periode_tahun: item.periodeTahun,
				periode_bulan: item.periodeBulan,
				jenis: item.jenis,
				tanda_tangan: item.tandaTangan ?? null,
				status: item.status ?? null,
				catatan: item.catatan ?? null,
				signed_at: item.signedAt ?? null,
				validated_by: item.validatedBy ?? null,
				validated_at: item.validatedAt ?? null,
				gaji: item.gajiOriginal ?? item.nominal,
				nama: item.namaPegawai,
				jbtn: item.jbtn ?? null,
				departemen: item.departemen ?? null,
				departemen_name: item.departemenName ?? null,
			}))
			.sort((a, b) => {
				const ta = a.signed_at ? Date.parse(a.signed_at) : 0;
				const tb = b.signed_at ? Date.parse(b.signed_at) : 0;
				return tb - ta;
			});

		return NextResponse.json({
			success: true,
			data: rows,
		});
	} catch (error) {
		return handleGajiError(
			error,
			"Error fetching validasi gaji",
			"Terjadi kesalahan saat mengambil data validasi"
		);
	}
}

// POST - Buat validasi gaji baru (tanda tangan pegawai)
export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body) {
			return NextResponse.json({ message: "Payload tidak valid" }, { status: 400 });
		}

		const gajiId = toInt(body.gaji_id);
		const tandaTangan = body.tanda_tangan;

		if (!gajiId || !tandaTangan) {
			return NextResponse.json(
				{ message: "Gaji ID dan tanda tangan wajib diisi" },
				{ status: 400 }
			);
		}

		await gqlServer(SIGN_GAJI_MUTATION, {
			input: {
				gajiId,
				tandaTangan: String(tandaTangan),
				catatan: body.catatan || undefined,
			},
		});

		return NextResponse.json({
			success: true,
			message: "Tanda tangan berhasil disimpan",
			data: null,
		});
	} catch (error) {
		return handleGajiError(
			error,
			"Error creating validasi gaji",
			"Terjadi kesalahan saat menyimpan tanda tangan"
		);
	}
}
