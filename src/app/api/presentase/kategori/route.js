import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handlePresentaseError,
	parseJsonBody,
	presentaseError,
	toFloat,
	toInt,
} from "@/lib/penilaian-proxy";

const KATEGORI_LIST_QUERY = `
	query {
		presentaseKategoriList {
			data {
				id_kategori
				nama_kategori
				presentase_dari_total
				keterangan
				total_unit_presentase
				jumlah_unit
			}
			summary {
				total_presentase
				sisa_presentase
			}
		}
	}
`;

const CREATE_KATEGORI_MUTATION = `
	mutation CreatePresentaseKategori($input: CreatePresentaseKategoriInput!) {
		createPresentaseKategori(input: $input)
	}
`;

const UPDATE_KATEGORI_MUTATION = `
	mutation UpdatePresentaseKategori($id_kategori: Int!, $input: UpdatePresentaseKategoriInput!) {
		updatePresentaseKategori(id_kategori: $id_kategori, input: $input)
	}
`;

const DELETE_KATEGORI_MUTATION = `
	mutation DeletePresentaseKategori($id_kategori: Int!) {
		deletePresentaseKategori(id_kategori: $id_kategori)
	}
`;

export async function GET() {
	try {
		await requireAuthToken();
		const data = await gqlServer(KATEGORI_LIST_QUERY);
		const result = data?.presentaseKategoriList || {};

		return NextResponse.json({
			status: "success",
			data: result.data || [],
			summary: result.summary || {
				total_presentase: 0,
				sisa_presentase: 100,
			},
		});
	} catch (error) {
		return handlePresentaseError(
			error,
			"Error fetching presentase kategori",
			"Terjadi kesalahan saat mengambil data kategori"
		);
	}
}

export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body) return presentaseError("Payload tidak valid");

		const presentaseNum = toFloat(body.presentase_dari_total);
		if (!body.nama_kategori || presentaseNum === undefined) {
			return presentaseError("Nama kategori dan presentase harus diisi");
		}
		if (presentaseNum < 0 || presentaseNum > 100) {
			return presentaseError("Presentase harus antara 0 dan 100");
		}

		const data = await gqlServer(CREATE_KATEGORI_MUTATION, {
			input: {
				nama_kategori: String(body.nama_kategori),
				presentase_dari_total: presentaseNum,
				keterangan: body.keterangan || null,
			},
		});

		return NextResponse.json({
			status: "success",
			message: "Kategori berhasil ditambahkan",
			data: { id_kategori: data?.createPresentaseKategori },
		});
	} catch (error) {
		return handlePresentaseError(
			error,
			"Error creating presentase kategori",
			"Terjadi kesalahan saat membuat kategori"
		);
	}
}

export async function PUT(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body) return presentaseError("Payload tidak valid");

		const idKategori = toInt(body.id_kategori);
		if (!idKategori) {
			return presentaseError("ID kategori harus diisi");
		}

		const presentaseNum = toFloat(body.presentase_dari_total);
		if (presentaseNum === undefined || presentaseNum < 0 || presentaseNum > 100) {
			return presentaseError("Presentase harus antara 0 dan 100");
		}

		await gqlServer(UPDATE_KATEGORI_MUTATION, {
			id_kategori: idKategori,
			input: {
				nama_kategori: String(body.nama_kategori ?? ""),
				presentase_dari_total: presentaseNum,
				keterangan: body.keterangan || null,
			},
		});

		return NextResponse.json({
			status: "success",
			message: "Kategori berhasil diupdate",
		});
	} catch (error) {
		return handlePresentaseError(
			error,
			"Error updating presentase kategori",
			"Terjadi kesalahan saat mengupdate kategori"
		);
	}
}

export async function DELETE(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body) return presentaseError("Payload tidak valid");

		const idKategori = toInt(body.id_kategori);
		if (!idKategori) {
			return presentaseError("ID kategori harus diisi");
		}

		await gqlServer(DELETE_KATEGORI_MUTATION, { id_kategori: idKategori });

		return NextResponse.json({
			status: "success",
			message: "Kategori berhasil dihapus",
		});
	} catch (error) {
		return handlePresentaseError(
			error,
			"Error deleting presentase kategori",
			"Terjadi kesalahan saat menghapus kategori"
		);
	}
}
