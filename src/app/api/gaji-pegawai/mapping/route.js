import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	gajiAdminError,
	handleGajiAdminError,
	parseJsonBody,
	toFloat,
	toInt,
} from "@/lib/gaji-proxy";

const GAJI_PEGAWAI_MAPPING_QUERY = `
	query GajiPegawaiMapping($filter: GajiPegawaiMappingFilterInput) {
		gajiPegawaiMapping(filter: $filter) {
			kategori {
				id
				nama
				urutan
				createdAt
			}
			pegawai {
				nik
				nama
				jabatan
				departemen
				namaDepartemen
				mulaiKontrak
				kategoriId
				namaKategori
				kategoriUrutan
				bpjsKesehatan
				bpjsKetenagakerjaan
			}
		}
	}
`;

const CREATE_KATEGORI_MUTATION = `
	mutation CreateGajiKategori($input: CreateGajiKategoriInput!) {
		createGajiKategori(input: $input) {
			success
			message
		}
	}
`;

const UPDATE_KATEGORI_MUTATION = `
	mutation UpdateGajiKategori($input: UpdateGajiKategoriInput!) {
		updateGajiKategori(input: $input) {
			success
			message
		}
	}
`;

const DELETE_KATEGORI_MUTATION = `
	mutation DeleteGajiKategori($id: Int!) {
		deleteGajiKategori(id: $id) {
			success
			message
		}
	}
`;

const SET_MAPPING_MUTATION = `
	mutation SetGajiPegawaiMapping($input: SetGajiPegawaiMappingInput!) {
		setGajiPegawaiMapping(input: $input) {
			success
			message
		}
	}
`;

const SET_BPJS_MUTATION = `
	mutation SetGajiPegawaiBpjs($input: SetGajiBpjsInput!) {
		setGajiPegawaiBpjs(input: $input) {
			success
			message
		}
	}
`;

const SET_BPJS_BULK_MUTATION = `
	mutation SetGajiPegawaiBpjsBulk($input: SetGajiBpjsBulkInput!) {
		setGajiPegawaiBpjsBulk(input: $input) {
			success
			message
		}
	}
`;

// GET - Ambil list kategori dan list pegawai kontrak
export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const search = searchParams.get("search") || "";
		const departemen = searchParams.get("departemen") || "";
		const kategoriId = searchParams.get("kategori_id") || "";
		const filterKontrakParam = searchParams.get("filter_kontrak");
		const filterKontrak =
			filterKontrakParam ||
			(searchParams.get("hanya_2018") === "false" ? "all" : "gte_2018");

		const gqlData = await gqlServer(GAJI_PEGAWAI_MAPPING_QUERY, {
			filter: {
				...(search ? { search } : {}),
				...(departemen ? { departemen } : {}),
				...(kategoriId ? { kategoriId } : {}),
				filterKontrak,
			},
		});
		const result = gqlData?.gajiPegawaiMapping || {};

		const kategoriList = (result.kategori || []).map((k) => ({
			id: k.id,
			nama: k.nama,
			urutan: k.urutan,
			created_at: k.createdAt ?? null,
		}));

		const pegawaiList = (result.pegawai || []).map((p) => ({
			nik: p.nik,
			nama: p.nama,
			jabatan: p.jabatan ?? null,
			departemen: p.departemen ?? null,
			nama_departemen: p.namaDepartemen ?? null,
			mulai_kontrak: p.mulaiKontrak ?? null,
			kategori_id: p.kategoriId ?? null,
			nama_kategori: p.namaKategori ?? null,
			kategori_urutan: p.kategoriUrutan ?? null,
			bpjs_kesehatan: p.bpjsKesehatan,
			bpjs_ketenagakerjaan: p.bpjsKetenagakerjaan,
		}));

		return NextResponse.json({
			status: "success",
			kategori: kategoriList,
			pegawai: pegawaiList,
		});
	} catch (error) {
		return handleGajiAdminError(
			error,
			"Error in GET /api/gaji-pegawai/mapping",
			"Gagal memuat data mapping"
		);
	}
}

// POST - Aksi CRUD kategori & simpan mapping
export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body) {
			return gajiAdminError("Payload tidak valid");
		}

		const { action } = body;

		if (action === "add_kategori") {
			const { nama, urutan } = body;
			if (!nama || !String(nama).trim()) {
				return gajiAdminError("Nama kategori wajib diisi");
			}
			const gqlData = await gqlServer(CREATE_KATEGORI_MUTATION, {
				input: {
					nama: String(nama).trim(),
					urutan: toInt(urutan) ?? 0,
				},
			});
			return NextResponse.json({
				status: "success",
				message: gqlData?.createGajiKategori?.message || "Kategori berhasil ditambahkan",
			});
		}

		if (action === "update_kategori") {
			const id = toInt(body.id);
			const { nama, urutan } = body;
			if (!id || !nama || !String(nama).trim()) {
				return gajiAdminError("Data kategori tidak valid");
			}
			const gqlData = await gqlServer(UPDATE_KATEGORI_MUTATION, {
				input: {
					id,
					nama: String(nama).trim(),
					urutan: toInt(urutan) ?? 0,
				},
			});
			return NextResponse.json({
				status: "success",
				message: gqlData?.updateGajiKategori?.message || "Kategori berhasil diperbarui",
			});
		}

		if (action === "delete_kategori") {
			const id = toInt(body.id);
			if (!id) {
				return gajiAdminError("ID kategori wajib diisi");
			}
			const gqlData = await gqlServer(DELETE_KATEGORI_MUTATION, { id });
			return NextResponse.json({
				status: "success",
				message: gqlData?.deleteGajiKategori?.message || "Kategori berhasil dihapus",
			});
		}

		if (action === "set_mapping") {
			const { nik_list, kategori_id } = body;
			if (!Array.isArray(nik_list) || nik_list.length === 0) {
				return gajiAdminError("Pilih minimal satu pegawai");
			}
			const parsedKategoriId =
				kategori_id !== null && kategori_id !== undefined && kategori_id !== ""
					? toInt(kategori_id)
					: null;
			if (kategori_id !== null && kategori_id !== undefined && kategori_id !== "" && parsedKategoriId === undefined) {
				return gajiAdminError("Data kategori tidak valid");
			}
			const gqlData = await gqlServer(SET_MAPPING_MUTATION, {
				input: {
					nikList: nik_list.map(String),
					kategoriId: parsedKategoriId,
				},
			});
			return NextResponse.json({
				status: "success",
				message:
					gqlData?.setGajiPegawaiMapping?.message ||
					`Mapping ${nik_list.length} pegawai berhasil disimpan`,
			});
		}

		if (action === "set_bpjs") {
			const { nik, bpjs_kesehatan, bpjs_ketenagakerjaan } = body;
			if (!nik) {
				return NextResponse.json({ message: "NIK wajib diisi" }, { status: 400 });
			}
			const gqlData = await gqlServer(SET_BPJS_MUTATION, {
				input: {
					nik: String(nik).trim(),
					bpjsKesehatan: toFloat(bpjs_kesehatan) ?? 0,
					bpjsKetenagakerjaan: toFloat(bpjs_ketenagakerjaan) ?? 0,
				},
			});
			return NextResponse.json({
				status: "success",
				message: gqlData?.setGajiPegawaiBpjs?.message || "Nominal BPJS berhasil disimpan",
			});
		}

		if (action === "set_bpjs_bulk") {
			const { nik_list, bpjs_kesehatan, bpjs_ketenagakerjaan } = body;
			if (!Array.isArray(nik_list) || nik_list.length === 0) {
				return NextResponse.json(
					{ message: "nik_list tidak boleh kosong" },
					{ status: 400 }
				);
			}
			const gqlData = await gqlServer(SET_BPJS_BULK_MUTATION, {
				input: {
					nikList: nik_list.map(String),
					bpjsKesehatan: toFloat(bpjs_kesehatan) ?? 0,
					bpjsKetenagakerjaan: toFloat(bpjs_ketenagakerjaan) ?? 0,
				},
			});
			return NextResponse.json({
				status: "success",
				message:
					gqlData?.setGajiPegawaiBpjsBulk?.message ||
					"Nominal BPJS massal berhasil disimpan",
			});
		}

		return gajiAdminError("Action tidak dikenal");
	} catch (error) {
		return handleGajiAdminError(
			error,
			"Error in POST /api/gaji-pegawai/mapping",
			"Gagal memproses aksi mapping"
		);
	}
}
