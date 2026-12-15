import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handlePenilaianError,
	parseJsonBody,
	penilaianError,
	toFloat,
	toInt,
} from "@/lib/penilaian-proxy";

const PARAMETERS_QUERY = `
	query {
		penilaianParameters {
			id
			kode
			nama_parameter
			kategori
			bobot_persen
			nilai_kondisi
			nilai_skor
			deskripsi
			is_aktif
		}
	}
`;

const CREATE_PARAMETER_MUTATION = `
	mutation CreatePenilaianParameter($input: CreateParameterPenilaianInput!) {
		createPenilaianParameter(input: $input)
	}
`;

const UPDATE_PARAMETER_MUTATION = `
	mutation UpdatePenilaianParameter($id: Int!, $input: UpdateParameterPenilaianInput!) {
		updatePenilaianParameter(id: $id, input: $input)
	}
`;

const DELETE_PARAMETER_MUTATION = `
	mutation DeletePenilaianParameter($id: Int!) {
		deletePenilaianParameter(id: $id)
	}
`;

export async function GET() {
	try {
		await requireAuthToken();
		const data = await gqlServer(PARAMETERS_QUERY);

		return NextResponse.json({
			success: true,
			data: data?.penilaianParameters || [],
		});
	} catch (error) {
		return handlePenilaianError(
			error,
			"Error in GET /api/penilaian/parameter"
		);
	}
}

export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body) return penilaianError("Payload tidak valid");

		if (!body.kode || !body.nama_parameter || !body.kategori) {
			return penilaianError("Kode, nama parameter, dan kategori wajib diisi");
		}

		await gqlServer(CREATE_PARAMETER_MUTATION, {
			input: {
				kode: String(body.kode),
				nama_parameter: String(body.nama_parameter),
				kategori: String(body.kategori),
				bobot_persen: toFloat(body.bobot_persen) ?? 0,
				nilai_kondisi: body.nilai_kondisi || null,
				nilai_skor:
					body.nilai_skor !== undefined &&
					body.nilai_skor !== null &&
					body.nilai_skor !== ""
						? toFloat(body.nilai_skor) ?? null
						: null,
				deskripsi: body.deskripsi || null,
			},
		});

		return NextResponse.json({
			success: true,
			message: "Parameter penilaian berhasil ditambahkan",
		});
	} catch (error) {
		return handlePenilaianError(
			error,
			"Error in POST /api/penilaian/parameter"
		);
	}
}

export async function PUT(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body) return penilaianError("Payload tidak valid");

		const id = toInt(body.id);
		if (!id) return penilaianError("ID parameter diperlukan");
		if (!body.nama_parameter) {
			return penilaianError("Nama parameter wajib diisi");
		}

		await gqlServer(UPDATE_PARAMETER_MUTATION, {
			id,
			input: {
				nama_parameter: String(body.nama_parameter),
				bobot_persen: toFloat(body.bobot_persen) ?? 0,
				nilai_kondisi: body.nilai_kondisi || null,
				nilai_skor:
					body.nilai_skor !== undefined &&
					body.nilai_skor !== null &&
					body.nilai_skor !== ""
						? toFloat(body.nilai_skor) ?? null
						: null,
				deskripsi: body.deskripsi || null,
				is_aktif: body.is_aktif === 0 ? 0 : 1,
			},
		});

		return NextResponse.json({
			success: true,
			message: "Parameter penilaian berhasil diperbarui",
		});
	} catch (error) {
		return handlePenilaianError(
			error,
			"Error in PUT /api/penilaian/parameter"
		);
	}
}

export async function DELETE(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const id = toInt(searchParams.get("id"));
		if (!id) return penilaianError("ID parameter diperlukan");

		await gqlServer(DELETE_PARAMETER_MUTATION, { id });

		return NextResponse.json({
			success: true,
			message: "Parameter penilaian berhasil dihapus",
		});
	} catch (error) {
		return handlePenilaianError(
			error,
			"Error in DELETE /api/penilaian/parameter"
		);
	}
}
