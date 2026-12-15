import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import { handleErrorJson, parseJsonBody, toInt } from "@/lib/absensi-proxy";

const LOAN_FIELDS = `
	id
	asset_id
	pegawai_id
	jenis_aset_diminta
	departemen_id
	tanggal_pinjam
	tenggat_pengembalian
	tanggal_kembali
	tujuan_peminjaman
	kondisi_keluar
	kondisi_kembali
	status_peminjaman
	alasan_penolakan
	created_by
	received_by
	created_at
	updated_at
	asset_nama
	serial_id
	jenis
	pegawai_nama
	jabatan
	departemen_nama
`;

const MY_IT_ASSET_LOANS_QUERY = `
	query MyItAssetLoans($filter: MyItAssetLoansFilterInput) {
		myItAssetLoans(filter: $filter) {
			${LOAN_FIELDS}
		}
	}
`;

const IT_ASSET_LOANS_QUERY = `
	query ItAssetLoans($filter: ItAssetLoansFilterInput) {
		itAssetLoans(filter: $filter) {
			${LOAN_FIELDS}
		}
	}
`;

const CREATE_MY_IT_ASSET_LOAN_MUTATION = `
	mutation CreateMyItAssetLoan($input: CreateMyItAssetLoanInput!) {
		createMyItAssetLoan(input: $input) {
			success
			id
		}
	}
`;

const PROCESS_IT_ASSET_LOAN_MUTATION = `
	mutation ProcessItAssetLoan($input: ProcessItAssetLoanInput!) {
		processItAssetLoan(input: $input) {
			success
		}
	}
`;

export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const status = searchParams.get("status") || "";
		const pegawaiIdParam = searchParams.get("pegawai_id");

		const filter = {};
		if (status && status !== "All") {
			filter.status = status;
		}

		// Jika ada pegawai_id, arahkan ke jalur self-service dan abaikan nilai pegawai_id (backend memakai JWT).
		if (pegawaiIdParam) {
			const gqlData = await gqlServer(MY_IT_ASSET_LOANS_QUERY, { filter });
			return NextResponse.json(gqlData?.myItAssetLoans || []);
		}

		const gqlData = await gqlServer(IT_ASSET_LOANS_QUERY, { filter });
		return NextResponse.json(gqlData?.itAssetLoans || []);
	} catch (error) {
		return handleErrorJson(
			error,
			"GET IT Asset Loans Error",
			"Gagal mengambil data peminjaman aset IT"
		);
	}
}

export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		const jenisAsetDiminta =
			typeof body?.jenis_aset_diminta === "string"
				? body.jenis_aset_diminta.trim()
				: "";

		if (!jenisAsetDiminta) {
			return NextResponse.json(
				{ error: "Jenis Aset wajib diisi" },
				{ status: 400 }
			);
		}

		const input = { jenis_aset_diminta: jenisAsetDiminta };
		if (body.tujuan_peminjaman) {
			input.tujuan_peminjaman = String(body.tujuan_peminjaman);
		}
		if (body.tenggat_pengembalian) {
			input.tenggat_pengembalian = String(body.tenggat_pengembalian);
		}
		if (body.tanggal_pinjam) {
			input.tanggal_pinjam = String(body.tanggal_pinjam);
		}

		const gqlData = await gqlServer(CREATE_MY_IT_ASSET_LOAN_MUTATION, { input });
		return NextResponse.json(
			{ success: true, id: gqlData?.createMyItAssetLoan?.id },
			{ status: 201 }
		);
	} catch (error) {
		return handleErrorJson(
			error,
			"POST IT Asset Loan Error",
			"Gagal mengajukan peminjaman aset IT"
		);
	}
}

export async function PUT(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		const loanId = toInt(body?.loan_id);
		const action = typeof body?.action === "string" ? body.action.trim() : "";

		if (!loanId || !action) {
			return NextResponse.json(
				{ error: "Missing loan_id or action" },
				{ status: 400 }
			);
		}

		const input = { action, loan_id: loanId };
		const hasAssetId =
			body.asset_id !== undefined &&
			body.asset_id !== null &&
			body.asset_id !== "";
		if (hasAssetId) {
			const assetId = toInt(body.asset_id);
			if (!assetId) {
				return NextResponse.json(
					{ error: "Asset ID tidak valid" },
					{ status: 400 }
				);
			}
			input.asset_id = assetId;
		}
		if (body.kondisi_keluar) {
			input.kondisi_keluar = String(body.kondisi_keluar);
		}
		if (body.alasan_penolakan !== undefined && body.alasan_penolakan !== null) {
			input.alasan_penolakan = String(body.alasan_penolakan);
		}
		if (body.kondisi_kembali) {
			input.kondisi_kembali = String(body.kondisi_kembali);
		}
		if (body.status_aset_baru) {
			input.status_aset_baru = String(body.status_aset_baru);
		}

		await gqlServer(PROCESS_IT_ASSET_LOAN_MUTATION, { input });
		return NextResponse.json({ success: true }, { status: 200 });
	} catch (error) {
		return handleErrorJson(
			error,
			"PUT IT Asset Return/Approve Error",
			"Gagal memproses peminjaman aset IT"
		);
	}
}
