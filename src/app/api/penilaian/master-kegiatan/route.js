import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handlePenilaianError,
	parseJsonBody,
	penilaianError,
	toInt,
} from "@/lib/penilaian-proxy";

const SUGGESTIONS_QUERY = `
	query GetMasterKegiatanSuggestions($pegawaiId: Int) {
		masterKegiatanSuggestions(pegawaiId: $pegawaiId) {
			id
			dep_id
			nama_kegiatan
			deskripsi
			prioritas
		}
	}
`;

const LIST_QUERY = `
	query GetMasterKegiatanList($filter: MasterKegiatanFilterInput) {
		masterKegiatanList(filter: $filter) {
			data {
				id
				dep_id
				nama_kegiatan
				deskripsi
				prioritas
				is_aktif
				nama_departemen
			}
			pagination {
				page
				limit
				total
				totalPages
			}
		}
	}
`;

const CREATE_MASTER_KEGIATAN_MUTATION = `
	mutation CreateMasterKegiatan($input: CreateMasterKegiatanInput!) {
		createMasterKegiatan(input: $input) {
			id
			dep_id
			nama_kegiatan
			deskripsi
			prioritas
			is_aktif
		}
	}
`;

export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const mode = searchParams.get("mode");

		if (mode === "suggestions") {
			const rawPegawaiId = searchParams.get("pegawai_id");
			const pegawaiId = rawPegawaiId ? toInt(rawPegawaiId) : undefined;
			if (rawPegawaiId && pegawaiId === undefined) {
				return penilaianError("Parameter pegawai_id tidak valid");
			}

			const data = await gqlServer(
				SUGGESTIONS_QUERY,
				pegawaiId !== undefined ? { pegawaiId } : {}
			);

			return NextResponse.json({
				success: true,
				data: data?.masterKegiatanSuggestions || [],
			});
		}

		const rawPage = searchParams.get("page");
		const rawLimit = searchParams.get("limit");
		const page = rawPage ? toInt(rawPage) : 1;
		const limit = rawLimit ? toInt(rawLimit) : 10;
		if (page === undefined || limit === undefined) {
			return penilaianError("Parameter page dan limit harus berupa angka");
		}

		const data = await gqlServer(LIST_QUERY, {
			filter: {
				page,
				limit,
				search: searchParams.get("search") || "",
				dept: searchParams.get("dept") || "all",
			},
		});
		const result = data?.masterKegiatanList || {};

		return NextResponse.json({
			success: true,
			data: result.data || [],
			pagination: result.pagination || { page, limit, total: 0, totalPages: 0 },
		});
	} catch (error) {
		return handlePenilaianError(
			error,
			"Error in GET /api/penilaian/master-kegiatan"
		);
	}
}

export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body) return penilaianError("Payload tidak valid");

		if (!body.nama_kegiatan || !String(body.nama_kegiatan).trim()) {
			return penilaianError("Nama kegiatan wajib diisi");
		}

		const data = await gqlServer(CREATE_MASTER_KEGIATAN_MUTATION, {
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
			message: "Master kegiatan berhasil ditambahkan",
			data: data?.createMasterKegiatan || null,
		});
	} catch (error) {
		return handlePenilaianError(
			error,
			"Error in POST /api/penilaian/master-kegiatan"
		);
	}
}
