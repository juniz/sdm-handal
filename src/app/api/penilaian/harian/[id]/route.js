import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handlePenilaianError,
	parseJsonBody,
	penilaianError,
	toFloat,
	toInt,
} from "@/lib/penilaian-proxy";

const UPDATE_HARIAN_MUTATION = `
	mutation UpdatePenilaianHarian($id: Int!, $input: UpdatePenilaianHarianInput!) {
		updatePenilaianHarian(id: $id, input: $input) {
			message
			data {
				id
				penilaian_id
				judul_kegiatan
				penjabaran
				prioritas
				status_selesai
				alasan_belum_selesai
				urutan
				selesai_at
			}
		}
	}
`;

const PROCESS_ACTION_MUTATION = `
	mutation ProcessPenilaianHarianAction($id: Int!, $input: PenilaianHarianActionInput!) {
		processPenilaianHarianAction(id: $id, input: $input) {
			message
			status
			skor_kegiatan
			skor_absensi
			skor_total
			approved_by
			catatan_supervisor
		}
	}
`;

const ALLOWED_ACTIONS = [
	"submit",
	"approve",
	"revisi",
	"cancel",
	"admin_revisi",
	"admin_draft",
	"cancel_approval",
];

function mapKegiatanItems(items) {
	if (!Array.isArray(items)) return [];
	return items.map((item) => {
		const mapped = {
			judul_kegiatan: String(item?.judul_kegiatan ?? ""),
		};
		const itemId = toInt(item?.id);
		if (itemId !== undefined) mapped.id = itemId;
		if (item?.penjabaran !== undefined) mapped.penjabaran = item.penjabaran;
		if (item?.prioritas !== undefined) mapped.prioritas = item.prioritas;
		if (item?.status_selesai !== undefined) {
			mapped.status_selesai = item.status_selesai;
		}
		if (item?.alasan_belum_selesai !== undefined) {
			mapped.alasan_belum_selesai = item.alasan_belum_selesai;
		}
		const urutan = toInt(item?.urutan);
		if (urutan !== undefined) mapped.urutan = urutan;
		if (item?.selesai_at !== undefined) mapped.selesai_at = item.selesai_at;
		return mapped;
	});
}

function buildActionResponseData(action, res) {
	if (action === "submit") {
		return {
			skor_kegiatan: res.skor_kegiatan,
			skor_absensi: res.skor_absensi,
			skor_total: res.skor_total,
			status: res.status,
		};
	}
	if (action === "approve") {
		return {
			status: res.status,
			approved_by: res.approved_by,
		};
	}
	if (action === "revisi" || action === "admin_revisi") {
		return {
			status: res.status,
			catatan_supervisor: res.catatan_supervisor,
		};
	}
	return { status: res.status };
}

export async function PUT(request, { params }) {
	try {
		await requireAuthToken();

		const { id: rawId } = await params;
		const id = toInt(rawId);
		if (!id) return penilaianError("ID penilaian tidak valid");

		const body = await parseJsonBody(request);
		if (!body) return penilaianError("Payload tidak valid");

		const input = {
			kegiatan: mapKegiatanItems(body.kegiatan),
		};
		if (body.alasan_terlambat !== undefined) {
			input.alasan_terlambat = body.alasan_terlambat;
		}
		if (body.sumber_absensi !== undefined) {
			input.sumber_absensi = body.sumber_absensi;
		}
		if (body.nilai_kondisi !== undefined) {
			input.nilai_kondisi = body.nilai_kondisi;
		}
		if (body.skor_absensi !== undefined) {
			input.skor_absensi =
				body.skor_absensi === null ? null : toFloat(body.skor_absensi) ?? null;
		}

		const data = await gqlServer(UPDATE_HARIAN_MUTATION, { id, input });
		const result = data?.updatePenilaianHarian;

		return NextResponse.json({
			success: true,
			message: result?.message || "Kegiatan harian berhasil diperbarui",
			data: result?.data || [],
		});
	} catch (error) {
		return handlePenilaianError(error, "Error in PUT /api/penilaian/harian/[id]");
	}
}

export async function POST(request, { params }) {
	try {
		await requireAuthToken();

		const { id: rawId } = await params;
		const id = toInt(rawId);
		if (!id) return penilaianError("ID penilaian tidak valid");

		const body = await parseJsonBody(request);
		if (!body) return penilaianError("Payload tidak valid");

		const action = body.action;
		if (!action || !ALLOWED_ACTIONS.includes(action)) {
			return penilaianError("Aksi tidak valid");
		}

		const data = await gqlServer(PROCESS_ACTION_MUTATION, {
			id,
			input: {
				action,
				catatan_supervisor: body.catatan_supervisor ?? null,
			},
		});
		const result = data?.processPenilaianHarianAction || {};

		return NextResponse.json({
			success: true,
			message: result.message,
			data: buildActionResponseData(action, result),
		});
	} catch (error) {
		return handlePenilaianError(
			error,
			"Error in POST /api/penilaian/harian/[id]"
		);
	}
}
