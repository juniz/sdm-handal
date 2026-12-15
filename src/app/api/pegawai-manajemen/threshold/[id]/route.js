import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handleRouteError,
	invalidPayloadResponse,
	parseJsonBody,
	toFloat,
	toInt,
} from "@/lib/pegawai-proxy";

const UPDATE_THRESHOLD_MUTATION = `
	mutation UpdateThreshold($id: Int!, $input: UpdateThresholdInput!) {
		updateThreshold(id: $id, input: $input)
	}
`;

const DELETE_THRESHOLD_MUTATION = `
	mutation DeleteThreshold($id: Int!) {
		deleteThreshold(id: $id)
	}
`;

// PUT - Update threshold
export async function PUT(request, { params }) {
	try {
		await requireAuthToken();

		const { id: rawId } = await params;
		const id = toInt(rawId);
		if (!rawId || id === undefined || id < 1) {
			return NextResponse.json(
				{ message: "ID threshold harus diisi" },
				{ status: 400 }
			);
		}

		const body = await parseJsonBody(request);
		if (!body) return invalidPayloadResponse();

		const input = {};
		if (body.kode_kelompok !== undefined) {
			input.kodeKelompok = body.kode_kelompok;
		}
		const thresholdPersen = toFloat(body.threshold_persen);
		if (thresholdPersen !== undefined) input.thresholdPersen = thresholdPersen;

		const bobotJabatan = toFloat(body.bobot_jabatan);
		if (bobotJabatan !== undefined) input.bobotJabatan = bobotJabatan;

		const bobotPersonal = toFloat(body.bobot_personal);
		if (bobotPersonal !== undefined) input.bobotPersonal = bobotPersonal;

		if (body.keterangan !== undefined) {
			input.keterangan = body.keterangan || null;
		}
		const status = toInt(body.status);
		if (status !== undefined) input.status = status;

		if (Object.keys(input).length === 0) {
			return NextResponse.json(
				{ message: "Tidak ada data yang diupdate" },
				{ status: 400 }
			);
		}

		await gqlServer(UPDATE_THRESHOLD_MUTATION, { id, input });

		return NextResponse.json({
			status: "success",
			message: "Threshold berhasil diupdate",
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error updating threshold",
			"Terjadi kesalahan saat mengupdate threshold"
		);
	}
}

// DELETE - Delete threshold
export async function DELETE(request, { params }) {
	try {
		await requireAuthToken();

		const { id: rawId } = await params;
		const id = toInt(rawId);
		if (!rawId || id === undefined || id < 1) {
			return NextResponse.json(
				{ message: "ID threshold harus diisi" },
				{ status: 400 }
			);
		}

		await gqlServer(DELETE_THRESHOLD_MUTATION, { id });

		return NextResponse.json({
			status: "success",
			message: "Threshold berhasil dihapus",
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error deleting threshold",
			"Terjadi kesalahan saat menghapus threshold"
		);
	}
}
