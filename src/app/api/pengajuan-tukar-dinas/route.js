import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import { handleTukarDinasError, parseJsonBody, toInt } from "@/lib/absensi-proxy";

const VALID_SHIFTS = ["Pagi", "Siang", "Malam"];
const VALID_STATUSES = ["Proses Pengajuan", "Disetujui", "Ditolak"];
const CREATE_REQUIRED_FIELDS = [
	"tanggal",
	"tgl_dinas",
	"shift1",
	"nik_ganti",
	"tgl_ganti",
	"shift2",
	"nik_pj",
	"kepentingan",
];

const LIST_QUERY = `
	query PengajuanTukarDinasList($filter: PengajuanTukarDinasFilterInput) {
		pengajuanTukarDinasList(filter: $filter) {
			data {
				no_pengajuan
				tanggal
				nik
				tgl_dinas
				shift1
				nik_ganti
				tgl_ganti
				shift2
				nik_pj
				kepentingan
				status
				alasan_ditolak
				nama_pemohon
				nama_pengganti
				nama_pj
			}
		}
	}
`;

const CREATE_MUTATION = `
	mutation CreatePengajuanTukarDinas($input: CreatePengajuanTukarDinasInput!) {
		createPengajuanTukarDinas(input: $input) {
			id
			no_pengajuan
			status
			message
		}
	}
`;

const UPDATE_STATUS_MUTATION = `
	mutation UpdatePengajuanTukarDinasStatus($input: UpdatePengajuanTukarDinasStatusInput!) {
		updatePengajuanTukarDinasStatus(input: $input) {
			success
			message
		}
	}
`;

const DELETE_MUTATION = `
	mutation DeletePengajuanTukarDinas($no_pengajuan: String!) {
		deletePengajuanTukarDinas(no_pengajuan: $no_pengajuan) {
			success
			message
		}
	}
`;

export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const rawLimit = searchParams.get("limit");
		const rawOffset = searchParams.get("offset");
		const limit = rawLimit ? toInt(rawLimit) : undefined;
		const offset = rawOffset ? toInt(rawOffset) : undefined;

		if ((rawLimit && limit === undefined) || (rawOffset && offset === undefined)) {
			return NextResponse.json(
				{ message: "Parameter paginasi tidak valid" },
				{ status: 400 }
			);
		}

		const filter = {};
		if (limit !== undefined) filter.limit = limit;
		if (offset !== undefined) filter.offset = offset;

		const gqlData = await gqlServer(
			LIST_QUERY,
			Object.keys(filter).length > 0 ? { filter } : {}
		);

		return NextResponse.json({
			status: 200,
			message: "Data pengajuan tukar dinas berhasil diambil",
			data: gqlData?.pengajuanTukarDinasList?.data || [],
		});
	} catch (error) {
		return handleTukarDinasError(
			error,
			"Error fetching pengajuan tukar dinas",
			"Terjadi kesalahan saat mengambil data pengajuan tukar dinas"
		);
	}
}

export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body || typeof body !== "object") {
			return NextResponse.json({ message: "Payload tidak valid" }, { status: 400 });
		}

		for (const field of CREATE_REQUIRED_FIELDS) {
			if (!body[field]) {
				return NextResponse.json(
					{ message: `Field ${field.replace("_", " ")} harus diisi` },
					{ status: 400 }
				);
			}
		}

		if (!VALID_SHIFTS.includes(body.shift1) || !VALID_SHIFTS.includes(body.shift2)) {
			return NextResponse.json(
				{ message: "Shift harus salah satu dari: Pagi, Siang, atau Malam" },
				{ status: 400 }
			);
		}

		const gqlData = await gqlServer(CREATE_MUTATION, {
			input: {
				tanggal: String(body.tanggal),
				tgl_dinas: String(body.tgl_dinas),
				shift1: String(body.shift1),
				nik_ganti: String(body.nik_ganti),
				tgl_ganti: String(body.tgl_ganti),
				shift2: String(body.shift2),
				nik_pj: String(body.nik_pj),
				kepentingan: String(body.kepentingan),
			},
		});
		const result = gqlData?.createPengajuanTukarDinas;

		return NextResponse.json({
			status: 201,
			message: result?.message || "Pengajuan tukar dinas berhasil disubmit",
			data: {
				id: result?.id ?? null,
				no_pengajuan: result?.no_pengajuan,
				status: result?.status || "Proses Pengajuan",
			},
		});
	} catch (error) {
		return handleTukarDinasError(
			error,
			"Error creating pengajuan tukar dinas",
			"Terjadi kesalahan saat membuat pengajuan tukar dinas"
		);
	}
}

export async function PUT(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body || typeof body !== "object") {
			return NextResponse.json({ message: "Payload tidak valid" }, { status: 400 });
		}

		const { no_pengajuan, status, alasan_ditolak } = body;

		if (!no_pengajuan) {
			return NextResponse.json(
				{ message: "Nomor pengajuan harus diisi" },
				{ status: 400 }
			);
		}
		if (!status) {
			return NextResponse.json(
				{ message: "Status harus diisi" },
				{ status: 400 }
			);
		}
		if (!VALID_STATUSES.includes(status)) {
			return NextResponse.json(
				{ message: "Status tidak valid" },
				{ status: 400 }
			);
		}
		if (status === "Ditolak" && !alasan_ditolak) {
			return NextResponse.json(
				{ message: "Alasan penolakan harus diisi" },
				{ status: 400 }
			);
		}

		const gqlData = await gqlServer(UPDATE_STATUS_MUTATION, {
			input: {
				no_pengajuan: String(no_pengajuan),
				status: String(status),
				...(alasan_ditolak !== undefined && alasan_ditolak !== null
					? { alasan_ditolak: String(alasan_ditolak) }
					: {}),
			},
		});

		return NextResponse.json({
			status: 200,
			message:
				gqlData?.updatePengajuanTukarDinasStatus?.message ||
				"Status pengajuan tukar dinas berhasil diupdate",
		});
	} catch (error) {
		return handleTukarDinasError(
			error,
			"Error updating pengajuan tukar dinas",
			"Terjadi kesalahan saat mengupdate pengajuan tukar dinas"
		);
	}
}

export async function DELETE(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		const noPengajuan =
			body?.no_pengajuan || new URL(request.url).searchParams.get("no_pengajuan");

		if (!noPengajuan) {
			return NextResponse.json(
				{ message: "Nomor pengajuan harus diisi" },
				{ status: 400 }
			);
		}

		const gqlData = await gqlServer(DELETE_MUTATION, {
			no_pengajuan: String(noPengajuan),
		});

		return NextResponse.json({
			status: 200,
			message:
				gqlData?.deletePengajuanTukarDinas?.message ||
				"Pengajuan tukar dinas berhasil dihapus",
		});
	} catch (error) {
		return handleTukarDinasError(
			error,
			"Error deleting pengajuan tukar dinas",
			"Terjadi kesalahan saat menghapus pengajuan tukar dinas"
		);
	}
}
