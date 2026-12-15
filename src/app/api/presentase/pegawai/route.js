import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handlePresentaseError,
	parseJsonBody,
	presentaseError,
	toFloat,
	toInt,
} from "@/lib/penilaian-proxy";

const PEGAWAI_LIST_QUERY = `
	query GetPresentasePegawaiList($id_unit: Int) {
		presentasePegawaiList(id_unit: $id_unit) {
			id_alokasi
			id_unit
			id_pegawai
			presentase_dari_unit
			nik
			nama_pegawai
			mulai_kontrak
			presentase_dari_kategori
			presentase_dari_total
			nama_kategori
			nama_departemen
			presentase_dari_total_efektif
		}
	}
`;

const CREATE_PEGAWAI_MUTATION = `
	mutation CreatePresentasePegawai($input: CreatePresentasePegawaiInput!) {
		createPresentasePegawai(input: $input)
	}
`;

const UPDATE_PEGAWAI_MUTATION = `
	mutation UpdatePresentasePegawai($id_alokasi: Int!, $input: UpdatePresentasePegawaiInput!) {
		updatePresentasePegawai(id_alokasi: $id_alokasi, input: $input)
	}
`;

const DELETE_PEGAWAI_MUTATION = `
	mutation DeletePresentasePegawai($id_alokasi: Int!) {
		deletePresentasePegawai(id_alokasi: $id_alokasi)
	}
`;

export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const rawIdUnit = searchParams.get("id_unit");
		const idUnit = rawIdUnit ? toInt(rawIdUnit) : undefined;
		if (rawIdUnit && idUnit === undefined) {
			return presentaseError("ID unit tidak valid");
		}

		const data = await gqlServer(
			PEGAWAI_LIST_QUERY,
			idUnit !== undefined ? { id_unit: idUnit } : {}
		);

		return NextResponse.json({
			status: "success",
			data: data?.presentasePegawaiList || [],
		});
	} catch (error) {
		return handlePresentaseError(
			error,
			"Error fetching presentase pegawai",
			"Terjadi kesalahan saat mengambil data alokasi pegawai"
		);
	}
}

export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body) return presentaseError("Payload tidak valid");

		const idUnit = toInt(body.id_unit);
		const idPegawai = toInt(body.id_pegawai);
		const presentaseNum = toFloat(body.presentase_dari_unit);
		if (!idUnit || !idPegawai || presentaseNum === undefined) {
			return presentaseError("Unit, pegawai dan presentase harus diisi");
		}
		if (presentaseNum < 0 || presentaseNum > 100) {
			return presentaseError("Presentase harus antara 0 dan 100");
		}

		const data = await gqlServer(CREATE_PEGAWAI_MUTATION, {
			input: {
				id_unit: idUnit,
				id_pegawai: idPegawai,
				presentase_dari_unit: presentaseNum,
			},
		});

		return NextResponse.json({
			status: "success",
			message: "Alokasi pegawai berhasil ditambahkan",
			data: { id_alokasi: data?.createPresentasePegawai },
		});
	} catch (error) {
		return handlePresentaseError(
			error,
			"Error creating presentase pegawai",
			"Terjadi kesalahan saat membuat alokasi pegawai"
		);
	}
}

export async function PUT(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body) return presentaseError("Payload tidak valid");

		const idAlokasi = toInt(body.id_alokasi);
		if (!idAlokasi) {
			return presentaseError("ID alokasi harus diisi");
		}

		const presentaseNum = toFloat(body.presentase_dari_unit);
		if (presentaseNum === undefined || presentaseNum < 0 || presentaseNum > 100) {
			return presentaseError("Presentase harus antara 0 dan 100");
		}

		await gqlServer(UPDATE_PEGAWAI_MUTATION, {
			id_alokasi: idAlokasi,
			input: {
				presentase_dari_unit: presentaseNum,
			},
		});

		return NextResponse.json({
			status: "success",
			message: "Alokasi pegawai berhasil diupdate",
		});
	} catch (error) {
		return handlePresentaseError(
			error,
			"Error updating presentase pegawai",
			"Terjadi kesalahan saat mengupdate alokasi pegawai"
		);
	}
}

export async function DELETE(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body) return presentaseError("Payload tidak valid");

		const idAlokasi = toInt(body.id_alokasi);
		if (!idAlokasi) {
			return presentaseError("ID alokasi harus diisi");
		}

		await gqlServer(DELETE_PEGAWAI_MUTATION, { id_alokasi: idAlokasi });

		return NextResponse.json({
			status: "success",
			message: "Alokasi pegawai berhasil dihapus",
		});
	} catch (error) {
		return handlePresentaseError(
			error,
			"Error deleting presentase pegawai",
			"Terjadi kesalahan saat menghapus alokasi pegawai"
		);
	}
}
