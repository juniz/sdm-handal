import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import { handleErrorJson, parseJsonBody, toInt } from "@/lib/absensi-proxy";

const RAPAT_LIST_QUERY = `
	query RapatList($filter: RapatFilterInput) {
		rapatList(filter: $filter) {
			data {
				id
				tanggal
				rapat
				nama
				instansi
				tanda_tangan
				urutan
			}
			metadata {
				filter {
					tanggal
					nama_rapat
					nama_peserta
					isToday
					search_by_nama
					limit
					total
				}
			}
		}
	}
`;

const CREATE_RAPAT_MUTATION = `
	mutation CreateRapat($input: CreateRapatInput!) {
		createRapat(input: $input) {
			success
			id
			message
		}
	}
`;

const UPDATE_RAPAT_MUTATION = `
	mutation UpdateRapat($input: UpdateRapatInput!) {
		updateRapat(input: $input) {
			success
			message
		}
	}
`;

const DELETE_RAPAT_MUTATION = `
	mutation DeleteRapat($id: Int!) {
		deleteRapat(id: $id) {
			success
			message
		}
	}
`;

const UPDATE_RAPAT_URUTAN_MUTATION = `
	mutation UpdateRapatUrutan($input: UpdateRapatUrutanInput!) {
		updateRapatUrutan(input: $input) {
			success
			message
		}
	}
`;

export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const tanggal = searchParams.get("tanggal");
		const namaRapat = searchParams.get("nama_rapat") || "";
		const namaPeserta = searchParams.get("nama_peserta") || "";
		const searchByNama = searchParams.get("search_by_nama") === "true";
		const rawLimit = searchParams.get("limit");
		const rawOffset = searchParams.get("offset");

		const filter = {};

		if (searchByNama) {
			filter.search_by_nama = true;
			filter.limit = 5;
			if (namaPeserta.trim()) {
				filter.nama_peserta = namaPeserta.trim();
			}
		} else {
			if (tanggal) filter.tanggal = tanggal;
			if (namaRapat.trim()) filter.nama_rapat = namaRapat.trim();
			if (namaPeserta.trim()) filter.nama_peserta = namaPeserta.trim();
			if (rawLimit !== null && rawLimit !== "") {
				const limit = toInt(rawLimit);
				if (limit === undefined) {
					return NextResponse.json(
						{ error: "Parameter limit tidak valid" },
						{ status: 400 }
					);
				}
				filter.limit = limit;
			}
		}

		if (rawOffset !== null && rawOffset !== "") {
			const offset = toInt(rawOffset);
			if (offset === undefined) {
				return NextResponse.json(
					{ error: "Parameter offset tidak valid" },
					{ status: 400 }
				);
			}
			filter.offset = offset;
		}

		const gqlData = await gqlServer(RAPAT_LIST_QUERY, { filter });
		const result = gqlData?.rapatList;

		return NextResponse.json({
			status: "success",
			data: result?.data || [],
			metadata: result?.metadata || {
				filter: {
					tanggal: searchByNama ? null : tanggal,
					nama_rapat: namaRapat,
					nama_peserta: namaPeserta,
					isToday: false,
					search_by_nama: searchByNama,
					limit: searchByNama ? 5 : null,
					total: 0,
				},
			},
		});
	} catch (error) {
		return handleErrorJson(
			error,
			"Error fetching rapat",
			"Terjadi kesalahan saat mengambil data rapat"
		);
	}
}

export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		const tanggal = typeof body?.tanggal === "string" ? body.tanggal.trim() : "";
		const rapat = typeof body?.rapat === "string" ? body.rapat.trim() : "";
		const nama = typeof body?.nama === "string" ? body.nama.trim() : "";
		const instansi =
			typeof body?.instansi === "string" ? body.instansi.trim() : "";

		if (!tanggal || !rapat || !nama || !instansi) {
			return NextResponse.json(
				{ error: "Semua field harus diisi" },
				{ status: 400 }
			);
		}

		const input = {
			tanggal,
			rapat,
			nama,
			instansi,
			urutan: toInt(body.urutan) ?? 0,
		};
		if (body.tanda_tangan !== undefined && body.tanda_tangan !== null) {
			input.tanda_tangan = String(body.tanda_tangan);
		}

		const gqlData = await gqlServer(CREATE_RAPAT_MUTATION, { input });
		const result = gqlData?.createRapat;

		return NextResponse.json({
			status: "success",
			message: result?.message || "Data rapat berhasil ditambahkan",
			data: { id: result?.id, insertId: result?.id },
		});
	} catch (error) {
		return handleErrorJson(
			error,
			"Error adding rapat",
			"Terjadi kesalahan saat menambah data rapat"
		);
	}
}

export async function PUT(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		const id = toInt(body?.id);
		if (!id) {
			return NextResponse.json(
				{ error: "ID rapat harus disertakan" },
				{ status: 400 }
			);
		}

		const tanggal = typeof body?.tanggal === "string" ? body.tanggal.trim() : "";
		const rapat = typeof body?.rapat === "string" ? body.rapat.trim() : "";
		const nama = typeof body?.nama === "string" ? body.nama.trim() : "";
		const instansi =
			typeof body?.instansi === "string" ? body.instansi.trim() : "";

		if (!tanggal || !rapat || !nama || !instansi) {
			return NextResponse.json(
				{ error: "Semua field harus diisi" },
				{ status: 400 }
			);
		}

		const input = {
			id,
			tanggal,
			rapat,
			nama,
			instansi,
			urutan: toInt(body.urutan) ?? 0,
		};
		if (body.tanda_tangan !== undefined && body.tanda_tangan !== null) {
			input.tanda_tangan = String(body.tanda_tangan);
		}

		const gqlData = await gqlServer(UPDATE_RAPAT_MUTATION, { input });
		const result = gqlData?.updateRapat;

		return NextResponse.json({
			status: "success",
			message: result?.message || "Data rapat berhasil diperbarui",
			data: { success: Boolean(result?.success ?? true) },
		});
	} catch (error) {
		return handleErrorJson(
			error,
			"Error updating rapat",
			"Terjadi kesalahan saat memperbarui data rapat"
		);
	}
}

export async function DELETE(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		const id = toInt(body?.id);
		if (!id) {
			return NextResponse.json(
				{ error: "ID rapat harus disertakan" },
				{ status: 400 }
			);
		}

		const gqlData = await gqlServer(DELETE_RAPAT_MUTATION, { id });
		const result = gqlData?.deleteRapat;

		return NextResponse.json({
			status: "success",
			message: result?.message || "Data rapat berhasil dihapus",
			data: { success: Boolean(result?.success ?? true) },
		});
	} catch (error) {
		return handleErrorJson(
			error,
			"Error deleting rapat",
			"Terjadi kesalahan saat menghapus data rapat"
		);
	}
}

export async function PATCH(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		const rawUpdates = body?.updates;
		if (!Array.isArray(rawUpdates) || rawUpdates.length === 0) {
			return NextResponse.json(
				{ error: "Data updates harus berupa array" },
				{ status: 400 }
			);
		}

		const updates = [];
		for (const item of rawUpdates) {
			const id = toInt(item?.id);
			const urutan = toInt(item?.urutan);
			if (!id || urutan === undefined) {
				return NextResponse.json(
					{ error: "ID dan urutan harus disertakan" },
					{ status: 400 }
				);
			}
			updates.push({ id, urutan });
		}

		const gqlData = await gqlServer(UPDATE_RAPAT_URUTAN_MUTATION, {
			input: { updates },
		});
		const result = gqlData?.updateRapatUrutan;

		return NextResponse.json({
			status: "success",
			message: result?.message || "Urutan rapat berhasil diperbarui",
		});
	} catch (error) {
		return handleErrorJson(
			error,
			"Error updating urutan rapat",
			"Terjadi kesalahan saat memperbarui urutan rapat"
		);
	}
}
