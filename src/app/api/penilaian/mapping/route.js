import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handlePenilaianError,
	parseJsonBody,
	penilaianError,
	toInt,
} from "@/lib/penilaian-proxy";

const MAPPINGS_QUERY = `
	query {
		supervisorMappings {
			id
			tipe_relasi
			pegawai_id
			supervisor_id
			tipe_unit
			kode_unit
			is_aktif
			is_auto_approve
			auto_approve_days
			berlaku_mulai
			berlaku_sampai
			dibuat_oleh
			nama_pegawai
			nik_pegawai
			nama_supervisor
			nik_supervisor
		}
	}
`;

const CREATE_MAPPING_MUTATION = `
	mutation CreateSupervisorMapping($input: CreateSupervisorMappingDto!) {
		createSupervisorMapping(input: $input)
	}
`;

const UPDATE_MAPPING_MUTATION = `
	mutation UpdateSupervisorMapping($id: Int!, $input: UpdateSupervisorMappingDto!) {
		updateSupervisorMapping(id: $id, input: $input)
	}
`;

const DELETE_MAPPING_MUTATION = `
	mutation DeleteSupervisorMapping($id: Int!) {
		deleteSupervisorMapping(id: $id)
	}
`;

export async function GET() {
	try {
		await requireAuthToken();
		const data = await gqlServer(MAPPINGS_QUERY);

		return NextResponse.json({
			success: true,
			data: data?.supervisorMappings || [],
		});
	} catch (error) {
		return handlePenilaianError(error, "Error in GET /api/penilaian/mapping");
	}
}

export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body) return penilaianError("Payload tidak valid");

		const supervisorId = toInt(body.supervisor_id);
		if (!body.tipe_relasi || !supervisorId || !body.berlaku_mulai) {
			return penilaianError(
				"Tipe relasi, supervisor, dan tanggal mulai berlaku wajib diisi"
			);
		}

		const pegawaiId = toInt(body.pegawai_id);
		if (body.tipe_relasi === "personal" && !pegawaiId) {
			return penilaianError("Pegawai wajib diisi untuk tipe relasi personal");
		}
		if (body.tipe_relasi === "unit" && (!body.tipe_unit || !body.kode_unit)) {
			return penilaianError(
				"Tipe unit dan kode unit wajib diisi untuk tipe relasi unit"
			);
		}

		await gqlServer(CREATE_MAPPING_MUTATION, {
			input: {
				tipe_relasi: body.tipe_relasi,
				pegawai_id: body.tipe_relasi === "personal" ? pegawaiId : null,
				supervisor_id: supervisorId,
				tipe_unit: body.tipe_relasi === "unit" ? body.tipe_unit : null,
				kode_unit: body.tipe_relasi === "unit" ? body.kode_unit : null,
				is_aktif: 1,
				is_auto_approve: Boolean(body.is_auto_approve),
				auto_approve_days: toInt(body.auto_approve_days) ?? 3,
				berlaku_mulai: body.berlaku_mulai,
				berlaku_sampai: body.berlaku_sampai || null,
			},
		});

		return NextResponse.json({
			success: true,
			message: "Mapping supervisor berhasil ditambahkan",
		});
	} catch (error) {
		return handlePenilaianError(error, "Error in POST /api/penilaian/mapping");
	}
}

export async function PUT(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body) return penilaianError("Payload tidak valid");

		const id = toInt(body.id);
		if (!id) return penilaianError("ID mapping diperlukan");

		const input = {};
		if (body.is_aktif !== undefined) {
			input.is_aktif = body.is_aktif === 0 ? 0 : 1;
		}
		if (body.is_auto_approve !== undefined) {
			input.is_auto_approve = Boolean(body.is_auto_approve);
		}
		if (body.auto_approve_days !== undefined) {
			input.auto_approve_days = toInt(body.auto_approve_days) ?? 3;
		}
		if (body.supervisor_id !== undefined) {
			const supervisorId = toInt(body.supervisor_id);
			if (supervisorId !== undefined) input.supervisor_id = supervisorId;
		}
		if (body.berlaku_mulai !== undefined) {
			input.berlaku_mulai = body.berlaku_mulai;
		}
		if (body.berlaku_sampai !== undefined) {
			input.berlaku_sampai = body.berlaku_sampai || null;
		}
		if (body.tipe_relasi !== undefined) {
			input.tipe_relasi = body.tipe_relasi;
			if (body.tipe_relasi === "personal") {
				input.pegawai_id = toInt(body.pegawai_id) ?? null;
				input.tipe_unit = null;
				input.kode_unit = null;
			} else if (body.tipe_relasi === "unit") {
				input.pegawai_id = null;
				input.tipe_unit = body.tipe_unit ?? null;
				input.kode_unit = body.kode_unit ?? null;
			}
		}

		await gqlServer(UPDATE_MAPPING_MUTATION, { id, input });

		return NextResponse.json({
			success: true,
			message: "Mapping supervisor berhasil diperbarui",
		});
	} catch (error) {
		return handlePenilaianError(error, "Error in PUT /api/penilaian/mapping");
	}
}

export async function DELETE(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const id = toInt(searchParams.get("id"));
		if (!id) return penilaianError("ID mapping diperlukan");

		await gqlServer(DELETE_MAPPING_MUTATION, { id });

		return NextResponse.json({
			success: true,
			message: "Mapping supervisor berhasil dihapus",
		});
	} catch (error) {
		return handlePenilaianError(
			error,
			"Error in DELETE /api/penilaian/mapping"
		);
	}
}
