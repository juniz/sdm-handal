import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handleRouteError,
	invalidPayloadResponse,
	parseJsonBody,
	toFloat,
	toInt,
} from "@/lib/pegawai-proxy";

const JNJ_JABATAN_LIST_QUERY = `
	query GetJnjJabatanList {
		jnjJabatanList {
			kode
			nama
			tnj
			indek
		}
	}
`;

const CREATE_JNJ_JABATAN_MUTATION = `
	mutation CreateJnjJabatan($input: CreateJnjJabatanInput!) {
		createJnjJabatan(input: $input)
	}
`;

const UPDATE_JNJ_JABATAN_MUTATION = `
	mutation UpdateJnjJabatan($input: UpdateJnjJabatanInput!) {
		updateJnjJabatan(input: $input)
	}
`;

const DELETE_JNJ_JABATAN_MUTATION = `
	mutation DeleteJnjJabatan($kode: String!) {
		deleteJnjJabatan(kode: $kode)
	}
`;

// GET - List jnj_jabatan
export async function GET() {
	try {
		const data = await gqlServer(JNJ_JABATAN_LIST_QUERY);
		return NextResponse.json({
			status: "success",
			data: data?.jnjJabatanList || [],
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error fetching jnj_jabatan",
			"Terjadi kesalahan saat mengambil data jenis jabatan"
		);
	}
}

// POST - Tambah jnj_jabatan
export async function POST(request) {
	try {
		await requireAuthToken();
		const body = await parseJsonBody(request);
		if (!body) return invalidPayloadResponse();

		const { kode, nama, tnj, indek } = body;
		if (!kode || !nama) {
			return NextResponse.json(
				{ message: "Kode dan nama harus diisi" },
				{ status: 400 }
			);
		}

		const input = { kode, nama };
		const parsedTnj = toFloat(tnj);
		const parsedIndek = toInt(indek);
		if (parsedTnj !== undefined) input.tnj = parsedTnj;
		if (parsedIndek !== undefined) input.indek = parsedIndek;

		await gqlServer(CREATE_JNJ_JABATAN_MUTATION, { input });

		return NextResponse.json({
			status: "success",
			message: "Jenis jabatan berhasil ditambahkan",
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error creating jnj_jabatan",
			"Terjadi kesalahan saat menambah jenis jabatan"
		);
	}
}

// PUT - Update jnj_jabatan
export async function PUT(request) {
	try {
		await requireAuthToken();
		const body = await parseJsonBody(request);
		if (!body) return invalidPayloadResponse();

		const { kode, nama, tnj, indek } = body;
		if (!kode) {
			return NextResponse.json(
				{ message: "Kode harus diisi" },
				{ status: 400 }
			);
		}

		const input = { kode };
		let hasUpdate = false;
		if (nama !== undefined) {
			input.nama = nama;
			hasUpdate = true;
		}
		const parsedTnj = toFloat(tnj);
		if (parsedTnj !== undefined) {
			input.tnj = parsedTnj;
			hasUpdate = true;
		}
		const parsedIndek = toInt(indek);
		if (parsedIndek !== undefined) {
			input.indek = parsedIndek;
			hasUpdate = true;
		}

		if (!hasUpdate) {
			return NextResponse.json(
				{ message: "Tidak ada data yang diupdate" },
				{ status: 400 }
			);
		}

		await gqlServer(UPDATE_JNJ_JABATAN_MUTATION, { input });

		return NextResponse.json({
			status: "success",
			message: "Jenis jabatan berhasil diupdate",
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error updating jnj_jabatan",
			"Terjadi kesalahan saat mengupdate jenis jabatan"
		);
	}
}

// DELETE - Hapus jnj_jabatan
export async function DELETE(request) {
	try {
		await requireAuthToken();
		const { searchParams } = new URL(request.url);
		const kode = searchParams.get("kode");

		if (!kode) {
			return NextResponse.json(
				{ message: "Kode harus diisi" },
				{ status: 400 }
			);
		}

		await gqlServer(DELETE_JNJ_JABATAN_MUTATION, { kode });

		return NextResponse.json({
			status: "success",
			message: "Jenis jabatan berhasil dihapus",
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error deleting jnj_jabatan",
			"Terjadi kesalahan saat menghapus jenis jabatan"
		);
	}
}
