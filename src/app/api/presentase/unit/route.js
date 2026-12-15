import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handlePresentaseError,
	parseJsonBody,
	presentaseError,
	toFloat,
	toInt,
} from "@/lib/penilaian-proxy";

const UNIT_LIST_QUERY = `
	query GetPresentaseUnitList($id_kategori: Int) {
		presentaseUnitList(id_kategori: $id_kategori) {
			id_unit
			id_kategori
			dep_id
			presentase_dari_kategori
			keterangan
			nama_kategori
			presentase_dari_total
			nama_departemen
			total_pegawai_presentase
			jumlah_pegawai
			presentase_dari_total_efektif
		}
	}
`;

const CREATE_UNIT_MUTATION = `
	mutation CreatePresentaseUnit($input: CreatePresentaseUnitInput!) {
		createPresentaseUnit(input: $input)
	}
`;

const UPDATE_UNIT_MUTATION = `
	mutation UpdatePresentaseUnit($id_unit: Int!, $input: UpdatePresentaseUnitInput!) {
		updatePresentaseUnit(id_unit: $id_unit, input: $input)
	}
`;

const DELETE_UNIT_MUTATION = `
	mutation DeletePresentaseUnit($id_unit: Int!) {
		deletePresentaseUnit(id_unit: $id_unit)
	}
`;

export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const rawIdKategori = searchParams.get("id_kategori");
		const idKategori = rawIdKategori ? toInt(rawIdKategori) : undefined;
		if (rawIdKategori && idKategori === undefined) {
			return presentaseError("ID kategori tidak valid");
		}

		const data = await gqlServer(
			UNIT_LIST_QUERY,
			idKategori !== undefined ? { id_kategori: idKategori } : {}
		);

		return NextResponse.json({
			status: "success",
			data: data?.presentaseUnitList || [],
		});
	} catch (error) {
		return handlePresentaseError(
			error,
			"Error fetching presentase unit",
			"Terjadi kesalahan saat mengambil data unit"
		);
	}
}

export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body) return presentaseError("Payload tidak valid");

		const idKategori = toInt(body.id_kategori);
		const presentaseNum = toFloat(body.presentase_dari_kategori);
		if (!idKategori || !body.dep_id || presentaseNum === undefined) {
			return presentaseError("Kategori, departemen, dan presentase harus diisi");
		}
		if (presentaseNum < 0 || presentaseNum > 100) {
			return presentaseError("Presentase harus antara 0 dan 100");
		}

		const data = await gqlServer(CREATE_UNIT_MUTATION, {
			input: {
				id_kategori: idKategori,
				dep_id: String(body.dep_id),
				presentase_dari_kategori: presentaseNum,
				keterangan: body.keterangan || null,
			},
		});

		return NextResponse.json({
			status: "success",
			message: "Unit berhasil ditambahkan",
			data: { id_unit: data?.createPresentaseUnit },
		});
	} catch (error) {
		return handlePresentaseError(
			error,
			"Error creating presentase unit",
			"Terjadi kesalahan saat membuat unit"
		);
	}
}

export async function PUT(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body) return presentaseError("Payload tidak valid");

		const idUnit = toInt(body.id_unit);
		if (!idUnit) {
			return presentaseError("ID unit harus diisi");
		}

		const presentaseNum = toFloat(body.presentase_dari_kategori);
		if (presentaseNum === undefined || presentaseNum < 0 || presentaseNum > 100) {
			return presentaseError("Presentase harus antara 0 dan 100");
		}

		await gqlServer(UPDATE_UNIT_MUTATION, {
			id_unit: idUnit,
			input: {
				presentase_dari_kategori: presentaseNum,
				keterangan: body.keterangan || null,
			},
		});

		return NextResponse.json({
			status: "success",
			message: "Unit berhasil diupdate",
		});
	} catch (error) {
		return handlePresentaseError(
			error,
			"Error updating presentase unit",
			"Terjadi kesalahan saat mengupdate unit"
		);
	}
}

export async function DELETE(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body) return presentaseError("Payload tidak valid");

		const idUnit = toInt(body.id_unit);
		if (!idUnit) {
			return presentaseError("ID unit harus diisi");
		}

		await gqlServer(DELETE_UNIT_MUTATION, { id_unit: idUnit });

		return NextResponse.json({
			status: "success",
			message: "Unit berhasil dihapus",
		});
	} catch (error) {
		return handlePresentaseError(
			error,
			"Error deleting presentase unit",
			"Terjadi kesalahan saat menghapus unit"
		);
	}
}
