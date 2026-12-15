import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handleRouteError,
	invalidPayloadResponse,
	parseJsonBody,
	toFloat,
	toInt,
} from "@/lib/pegawai-proxy";

const THRESHOLD_LIST_QUERY = `
	query GetThresholdList($search: String, $page: Int, $limit: Int) {
		thresholdList(search: $search, page: $page, limit: $limit) {
			data {
				idThreshold
				kodeKelompok
				thresholdPersen
				bobotJabatan
				bobotPersonal
				keterangan
				status
				createdAt
				updatedAt
				namaKelompok
				indek
			}
			pagination { page limit total totalPages }
		}
	}
`;

const CREATE_THRESHOLD_MUTATION = `
	mutation CreateThreshold($input: CreateThresholdInput!) {
		createThreshold(input: $input)
	}
`;

// GET - List thresholds with pagination and search
export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const search = searchParams.get("search") || undefined;
		const rawPage = searchParams.get("page");
		const rawLimit = searchParams.get("limit");
		const page = rawPage ? toInt(rawPage) : 1;
		const limit = rawLimit ? toInt(rawLimit) : 10;

		if (page === undefined || limit === undefined) {
			return NextResponse.json(
				{ message: "Parameter page dan limit harus berupa angka" },
				{ status: 400 }
			);
		}

		const data = await gqlServer(THRESHOLD_LIST_QUERY, {
			search,
			page,
			limit,
		});

		const list = data?.thresholdList || {};
		const rows = (list.data || []).map((row) => ({
			id_threshold: row.idThreshold,
			kode_kelompok: row.kodeKelompok,
			threshold_persen: row.thresholdPersen,
			bobot_jabatan: row.bobotJabatan,
			bobot_personal: row.bobotPersonal,
			keterangan: row.keterangan,
			status: row.status,
			created_at: row.createdAt,
			updated_at: row.updatedAt,
			nama_kelompok: row.namaKelompok,
			indek: row.indek,
		}));

		return NextResponse.json({
			status: "success",
			data: rows,
			pagination: list.pagination || { page, limit, total: 0, totalPages: 0 },
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error fetching thresholds",
			"Terjadi kesalahan saat mengambil data threshold"
		);
	}
}

// POST - Create new threshold
export async function POST(request) {
	try {
		await requireAuthToken();
		const body = await parseJsonBody(request);
		if (!body) return invalidPayloadResponse();

		const thresholdPersen = toFloat(body.threshold_persen);
		if (!body.kode_kelompok || thresholdPersen === undefined) {
			return NextResponse.json(
				{ message: "Kode Kelompok dan Threshold Persen wajib diisi" },
				{ status: 400 }
			);
		}

		const input = {
			kodeKelompok: body.kode_kelompok,
			thresholdPersen,
			keterangan: body.keterangan || null,
		};
		const bobotJabatan = toFloat(body.bobot_jabatan);
		const bobotPersonal = toFloat(body.bobot_personal);
		if (bobotJabatan !== undefined) input.bobotJabatan = bobotJabatan;
		if (bobotPersonal !== undefined) input.bobotPersonal = bobotPersonal;

		await gqlServer(CREATE_THRESHOLD_MUTATION, { input });

		return NextResponse.json({
			status: "success",
			message: "Threshold berhasil ditambahkan",
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error creating threshold",
			"Terjadi kesalahan saat menambah threshold"
		);
	}
}
