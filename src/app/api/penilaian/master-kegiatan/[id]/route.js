import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handlePenilaianError,
	parseJsonBody,
	penilaianError,
	toInt,
} from "@/lib/penilaian-proxy";

const UPDATE_MASTER_KEGIATAN_MUTATION = `
	mutation UpdateMasterKegiatan($id: Int!, $input: UpdateMasterKegiatanInput!) {
		updateMasterKegiatan(id: $id, input: $input)
	}
`;

const DELETE_MASTER_KEGIATAN_MUTATION = `
	mutation DeleteMasterKegiatan($id: Int!) {
		deleteMasterKegiatan(id: $id)
	}
`;

export async function PUT(request, { params }) {
	try {
		await requireAuthToken();

		const { id: rawId } = await params;
		const id = toInt(rawId);
		if (!id) return penilaianError("ID master kegiatan tidak valid");

		const body = await parseJsonBody(request);
		if (!body) return penilaianError("Payload tidak valid");

		if (!body.nama_kegiatan || !String(body.nama_kegiatan).trim()) {
			return penilaianError("Nama kegiatan wajib diisi");
		}

		await gqlServer(UPDATE_MASTER_KEGIATAN_MUTATION, {
			id,
			input: {
				dep_id: body.dep_id || null,
				nama_kegiatan: String(body.nama_kegiatan),
				deskripsi: body.deskripsi || null,
				prioritas: body.prioritas || "sedang",
				is_aktif:
					body.is_aktif === undefined ? 1 : toInt(body.is_aktif) ?? 1,
			},
		});

		return NextResponse.json({
			success: true,
			message: "Master kegiatan berhasil diperbarui",
		});
	} catch (error) {
		return handlePenilaianError(
			error,
			"Error in PUT /api/penilaian/master-kegiatan/[id]"
		);
	}
}

export async function DELETE(request, { params }) {
	try {
		await requireAuthToken();

		const { id: rawId } = await params;
		const id = toInt(rawId);
		if (!id) return penilaianError("ID master kegiatan tidak valid");

		await gqlServer(DELETE_MASTER_KEGIATAN_MUTATION, { id });

		return NextResponse.json({
			success: true,
			message: "Master kegiatan berhasil dihapus",
		});
	} catch (error) {
		return handlePenilaianError(
			error,
			"Error in DELETE /api/penilaian/master-kegiatan/[id]"
		);
	}
}
