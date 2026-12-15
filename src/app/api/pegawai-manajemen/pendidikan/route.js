import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handleRouteError,
	invalidPayloadResponse,
	parseJsonBody,
	toFloat,
	toInt,
} from "@/lib/pegawai-proxy";

const PENDIDIKAN_LIST_QUERY = `
	query GetPendidikanList {
		pendidikanList {
			tingkat
			indek
			gapok1
			kenaikan
			maksimal
		}
	}
`;

const CREATE_PENDIDIKAN_MUTATION = `
	mutation CreatePendidikan($input: CreatePendidikanInput!) {
		createPendidikan(input: $input)
	}
`;

const UPDATE_PENDIDIKAN_MUTATION = `
	mutation UpdatePendidikan($input: UpdatePendidikanInput!) {
		updatePendidikan(input: $input)
	}
`;

const DELETE_PENDIDIKAN_MUTATION = `
	mutation DeletePendidikan($tingkat: String!) {
		deletePendidikan(tingkat: $tingkat)
	}
`;

// GET - List pendidikan
export async function GET() {
	try {
		const data = await gqlServer(PENDIDIKAN_LIST_QUERY);
		return NextResponse.json({
			status: "success",
			data: data?.pendidikanList || [],
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error fetching pendidikan",
			"Terjadi kesalahan saat mengambil data pendidikan"
		);
	}
}

// POST - Tambah pendidikan
export async function POST(request) {
	try {
		await requireAuthToken();
		const body = await parseJsonBody(request);
		if (!body) return invalidPayloadResponse();

		const { tingkat, indek, gapok1, kenaikan, maksimal } = body;
		if (!tingkat) {
			return NextResponse.json(
				{ message: "Tingkat pendidikan harus diisi" },
				{ status: 400 }
			);
		}

		const input = { tingkat };
		const parsedIndek = toInt(indek);
		const parsedGapok1 = toFloat(gapok1);
		const parsedKenaikan = toFloat(kenaikan);
		const parsedMaksimal = toInt(maksimal);
		if (parsedIndek !== undefined) input.indek = parsedIndek;
		if (parsedGapok1 !== undefined) input.gapok1 = parsedGapok1;
		if (parsedKenaikan !== undefined) input.kenaikan = parsedKenaikan;
		if (parsedMaksimal !== undefined) input.maksimal = parsedMaksimal;

		await gqlServer(CREATE_PENDIDIKAN_MUTATION, { input });

		return NextResponse.json({
			status: "success",
			message: "Pendidikan berhasil ditambahkan",
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error creating pendidikan",
			"Terjadi kesalahan saat menambah pendidikan"
		);
	}
}

// PUT - Update pendidikan
export async function PUT(request) {
	try {
		await requireAuthToken();
		const body = await parseJsonBody(request);
		if (!body) return invalidPayloadResponse();

		const { tingkat, indek, gapok1, kenaikan, maksimal } = body;
		if (!tingkat) {
			return NextResponse.json(
				{ message: "Tingkat pendidikan harus diisi" },
				{ status: 400 }
			);
		}

		const input = { tingkat };
		let hasUpdate = false;
		const parsedIndek = toInt(indek);
		const parsedGapok1 = toFloat(gapok1);
		const parsedKenaikan = toFloat(kenaikan);
		const parsedMaksimal = toInt(maksimal);
		if (parsedIndek !== undefined) {
			input.indek = parsedIndek;
			hasUpdate = true;
		}
		if (parsedGapok1 !== undefined) {
			input.gapok1 = parsedGapok1;
			hasUpdate = true;
		}
		if (parsedKenaikan !== undefined) {
			input.kenaikan = parsedKenaikan;
			hasUpdate = true;
		}
		if (parsedMaksimal !== undefined) {
			input.maksimal = parsedMaksimal;
			hasUpdate = true;
		}

		if (!hasUpdate) {
			return NextResponse.json(
				{ message: "Tidak ada data yang diupdate" },
				{ status: 400 }
			);
		}

		await gqlServer(UPDATE_PENDIDIKAN_MUTATION, { input });

		return NextResponse.json({
			status: "success",
			message: "Pendidikan berhasil diupdate",
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error updating pendidikan",
			"Terjadi kesalahan saat mengupdate pendidikan"
		);
	}
}

// DELETE - Hapus pendidikan
export async function DELETE(request) {
	try {
		await requireAuthToken();
		const { searchParams } = new URL(request.url);
		const tingkat = searchParams.get("tingkat");

		if (!tingkat) {
			return NextResponse.json(
				{ message: "Tingkat pendidikan harus diisi" },
				{ status: 400 }
			);
		}

		await gqlServer(DELETE_PENDIDIKAN_MUTATION, { tingkat });

		return NextResponse.json({
			status: "success",
			message: "Pendidikan berhasil dihapus",
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error deleting pendidikan",
			"Terjadi kesalahan saat menghapus pendidikan"
		);
	}
}
