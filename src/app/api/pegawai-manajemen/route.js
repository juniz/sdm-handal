import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	PEGAWAI_BASE_GQL_FIELDS,
	handleRouteError,
	invalidPayloadResponse,
	mapPegawaiBase,
	parseJsonBody,
	toFloat,
	toInt,
} from "@/lib/pegawai-proxy";

const PEGAWAI_LIST_QUERY = `
	query GetPegawaiManajemenList($filter: PegawaiManajemenFilterInput, $page: Int, $limit: Int) {
		pegawaiManajemenList(filter: $filter, page: $page, limit: $limit) {
			data {
				${PEGAWAI_BASE_GQL_FIELDS}
				namaSttsKerja namaPangkat thresholdPersen bobotJabatan bobotPersonal
				jnjIndek kelIndek resIndek emIndek pendIndek evalIndek capaiIndek
				remunerasiPercentage
			}
			pagination { page limit total totalPages }
			meta { totalAggregateIndex }
			stats { totalAktif polri pns nonPnsPolri }
		}
	}
`;

const CREATE_PEGAWAI_MUTATION = `
	mutation CreatePegawaiManajemen($input: CreatePegawaiManajemenInput!) {
		createPegawaiManajemen(input: $input)
	}
`;

const UPDATE_PEGAWAI_MUTATION = `
	mutation UpdatePegawaiManajemen($id: Int!, $input: UpdatePegawaiManajemenInput!) {
		updatePegawaiManajemen(id: $id, input: $input)
	}
`;

const DELETE_PEGAWAI_MUTATION = `
	mutation DeletePegawaiManajemen($id: Int!) {
		deletePegawaiManajemen(id: $id)
	}
`;

const STRING_FIELD_MAP = [
	["nik", "nik"],
	["nama", "nama"],
	["jbtn", "jbtn"],
	["jnj_jabatan", "jnjJabatan"],
	["kode_kelompok", "kodeKelompok"],
	["kode_resiko", "kodeResiko"],
	["kode_emergency", "kodeEmergency"],
	["departemen", "departemen"],
	["bidang", "bidang"],
	["stts_wp", "sttsWp"],
	["stts_kerja", "sttsKerja"],
	["npwp", "npwp"],
	["pendidikan", "pendidikan"],
	["tmp_lahir", "tmpLahir"],
	["alamat", "alamat"],
	["kota", "kota"],
	["bpd", "bpd"],
	["rekening", "rekening"],
	["no_ktp", "noKtp"],
];

const ENUM_STRING_FIELDS = [
	["jk", "jk"],
	["ms_kerja", "msKerja"],
	["stts_aktif", "sttsAktif"],
];

const INT_FIELDS = [
	["wajibmasuk", "wajibmasuk"],
	["indek", "indek"],
	["cuti_diambil", "cutiDiambil"],
];

const FLOAT_FIELDS = [
	["gapok", "gapok"],
	["pengurang", "pengurang"],
	["dankes", "dankes"],
];

function buildPegawaiInput(body, isCreate) {
	const input = {};

	for (const [snake, camel] of STRING_FIELD_MAP) {
		if (body[snake] !== undefined && body[snake] !== null) {
			input[camel] = String(body[snake]);
		}
	}
	for (const [snake, camel] of ENUM_STRING_FIELDS) {
		if (body[snake]) {
			input[camel] = String(body[snake]);
		}
	}
	for (const [snake, camel] of INT_FIELDS) {
		const num = toInt(body[snake]);
		if (num !== undefined) input[camel] = num;
	}
	for (const [snake, camel] of FLOAT_FIELDS) {
		const num = toFloat(body[snake]);
		if (num !== undefined) input[camel] = num;
	}

	if (body.tgl_lahir) input.tglLahir = String(body.tgl_lahir);
	if (body.mulai_kerja) input.mulaiKerja = String(body.mulai_kerja);
	if (body.mulai_kontrak !== undefined) {
		input.mulaiKontrak = body.mulai_kontrak || null;
	}
	if (body.photo !== undefined) {
		input.photo = body.photo || null;
	}
	if (body.indexins) {
		input.indexins = String(body.indexins);
	} else if (isCreate && body.departemen) {
		input.indexins = String(body.departemen);
	}

	return input;
}

// GET - List pegawai dengan pagination, search, filter
export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const rawPage = searchParams.get("page");
		const rawLimit = searchParams.get("limit");
		const page = rawPage ? toInt(rawPage) : 1;
		const limit = rawLimit ? toInt(rawLimit) : 20;

		if (page === undefined || limit === undefined) {
			return NextResponse.json(
				{ message: "Parameter page dan limit harus berupa angka" },
				{ status: 400 }
			);
		}

		const filter = {};
		const search = searchParams.get("search");
		const departemen = searchParams.get("departemen");
		const sttsAktif = searchParams.get("stts_aktif");
		const jenisPegawai = searchParams.get("jenis_pegawai");
		if (search) filter.search = search;
		if (departemen) filter.departemen = departemen;
		if (sttsAktif) filter.sttsAktif = sttsAktif;
		if (jenisPegawai) filter.jenisPegawai = jenisPegawai;

		const data = await gqlServer(PEGAWAI_LIST_QUERY, {
			filter: Object.keys(filter).length > 0 ? filter : undefined,
			page,
			limit,
		});

		const list = data?.pegawaiManajemenList || {};
		const rows = (list.data || []).map((item) => ({
			...mapPegawaiBase(item),
			nama_stts_kerja: item.namaSttsKerja,
			nama_pangkat: item.namaPangkat,
			threshold_persen: item.thresholdPersen,
			bobot_jabatan: item.bobotJabatan,
			bobot_personal: item.bobotPersonal,
			jnj_indek: item.jnjIndek,
			kel_indek: item.kelIndek,
			res_indek: item.resIndek,
			em_indek: item.emIndek,
			pend_indek: item.pendIndek,
			eval_indek: item.evalIndek,
			capai_indek: item.capaiIndek,
			remunerasi_percentage: item.remunerasiPercentage,
		}));

		const s = list.stats || {};
		return NextResponse.json({
			status: "success",
			data: rows,
			pagination: list.pagination || { page, limit, total: 0, totalPages: 0 },
			meta: {
				total_aggregate_index: list.meta?.totalAggregateIndex ?? 1,
			},
			stats: {
				total_aktif: s.totalAktif ?? 0,
				polri: s.polri ?? 0,
				pns: s.pns ?? 0,
				non_pns_polri: s.nonPnsPolri ?? 0,
			},
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error fetching pegawai",
			"Terjadi kesalahan saat mengambil data pegawai"
		);
	}
}

// POST - Insert pegawai baru
export async function POST(request) {
	try {
		await requireAuthToken();
		const body = await parseJsonBody(request);
		if (!body) return invalidPayloadResponse();

		if (!body.nik || !body.nama || !body.jbtn || !body.departemen) {
			return NextResponse.json(
				{ message: "NIK, nama, jabatan, dan departemen wajib diisi" },
				{ status: 400 }
			);
		}
		if (!body.tgl_lahir || !body.mulai_kerja) {
			return NextResponse.json(
				{ message: "Tanggal lahir dan mulai kerja wajib diisi" },
				{ status: 400 }
			);
		}

		await gqlServer(CREATE_PEGAWAI_MUTATION, {
			input: buildPegawaiInput(body, true),
		});

		return NextResponse.json({
			status: "success",
			message: "Pegawai berhasil ditambahkan",
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error creating pegawai",
			"Terjadi kesalahan saat menambah pegawai"
		);
	}
}

// PUT - Update pegawai
export async function PUT(request) {
	try {
		await requireAuthToken();
		const body = await parseJsonBody(request);
		if (!body) return invalidPayloadResponse();

		const id = toInt(body.id);
		if (!id) {
			return NextResponse.json(
				{ message: "ID pegawai harus diisi" },
				{ status: 400 }
			);
		}

		const input = buildPegawaiInput(body, false);
		if (Object.keys(input).length === 0) {
			return NextResponse.json(
				{ message: "Tidak ada data yang diupdate" },
				{ status: 400 }
			);
		}

		await gqlServer(UPDATE_PEGAWAI_MUTATION, { id, input });

		return NextResponse.json({
			status: "success",
			message: "Pegawai berhasil diupdate",
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error updating pegawai",
			"Terjadi kesalahan saat mengupdate pegawai"
		);
	}
}

// DELETE - Hapus pegawai
export async function DELETE(request) {
	try {
		await requireAuthToken();
		const { searchParams } = new URL(request.url);
		const rawId = searchParams.get("id");
		const id = toInt(rawId);

		if (!rawId || id === undefined) {
			return NextResponse.json(
				{ message: "ID pegawai harus diisi" },
				{ status: 400 }
			);
		}

		await gqlServer(DELETE_PEGAWAI_MUTATION, { id });

		return NextResponse.json({
			status: "success",
			message: "Pegawai berhasil diubah status menjadi KELUAR",
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error updating pegawai status",
			"Terjadi kesalahan saat mengubah status pegawai"
		);
	}
}
