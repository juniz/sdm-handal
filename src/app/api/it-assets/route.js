import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import { handleErrorJson, parseJsonBody, toInt } from "@/lib/absensi-proxy";

const IT_ASSETS_QUERY = `
	query ItAssets($filter: ItAssetFilterInput) {
		itAssets(filter: $filter) {
			id
			serial_id
			nama
			jenis
			vendor
			tanggal_beli
			garansi_berakhir
			status
			kondisi
			lokasi_departemen_id
			nama_departemen
			created_at
			updated_at
		}
	}
`;

const CREATE_IT_ASSET_MUTATION = `
	mutation CreateItAsset($input: CreateItAssetInput!) {
		createItAsset(input: $input) {
			success
			id
		}
	}
`;

const UPDATE_IT_ASSET_MUTATION = `
	mutation UpdateItAsset($input: UpdateItAssetInput!) {
		updateItAsset(input: $input) {
			success
		}
	}
`;

const DELETE_IT_ASSET_MUTATION = `
	mutation DeleteItAsset($id: Int!) {
		deleteItAsset(id: $id) {
			success
		}
	}
`;

export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const search = searchParams.get("search") || "";
		const status = searchParams.get("status") || "";

		const filter = {};
		if (search) filter.search = search;
		if (status && status !== "All") filter.status = status;

		const gqlData = await gqlServer(IT_ASSETS_QUERY, { filter });
		return NextResponse.json(gqlData?.itAssets || []);
	} catch (error) {
		return handleErrorJson(
			error,
			"GET IT Assets API Error",
			"Gagal mengambil data aset IT"
		);
	}
}

export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		const nama = typeof body?.nama === "string" ? body.nama.trim() : "";
		const jenis = typeof body?.jenis === "string" ? body.jenis.trim() : "";
		if (!nama || !jenis) {
			return NextResponse.json(
				{ error: "Nama dan Jenis barang wajib diisi" },
				{ status: 400 }
			);
		}

		const input = {
			nama,
			jenis,
			status: body.status || "Tersedia",
			kondisi: body.kondisi || "Baik",
		};
		if (body.serial_id) input.serial_id = String(body.serial_id);
		if (body.vendor) input.vendor = String(body.vendor);
		if (body.lokasi_departemen_id) {
			input.lokasi_departemen_id = String(body.lokasi_departemen_id);
		}
		if (body.tanggal_beli) input.tanggal_beli = String(body.tanggal_beli);
		if (body.garansi_berakhir) {
			input.garansi_berakhir = String(body.garansi_berakhir);
		}

		const gqlData = await gqlServer(CREATE_IT_ASSET_MUTATION, { input });
		return NextResponse.json(
			{ success: true, id: gqlData?.createItAsset?.id },
			{ status: 201 }
		);
	} catch (error) {
		return handleErrorJson(
			error,
			"POST IT Assets API Error",
			"Gagal menambahkan aset IT"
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
				{ error: "Asset ID is required" },
				{ status: 400 }
			);
		}

		const nama = typeof body?.nama === "string" ? body.nama.trim() : "";
		const jenis = typeof body?.jenis === "string" ? body.jenis.trim() : "";
		if (!nama || !jenis) {
			return NextResponse.json(
				{ error: "Nama dan Jenis barang wajib diisi" },
				{ status: 400 }
			);
		}
		if (!body?.status) {
			return NextResponse.json(
				{ error: "Status aset wajib diisi" },
				{ status: 400 }
			);
		}
		if (!body?.kondisi) {
			return NextResponse.json(
				{ error: "Kondisi aset wajib diisi" },
				{ status: 400 }
			);
		}

		const input = {
			id,
			nama,
			jenis,
			status: String(body.status),
			kondisi: String(body.kondisi),
			serial_id: body.serial_id ? String(body.serial_id) : null,
			vendor: body.vendor ? String(body.vendor) : null,
			lokasi_departemen_id: body.lokasi_departemen_id
				? String(body.lokasi_departemen_id)
				: null,
			tanggal_beli: body.tanggal_beli ? String(body.tanggal_beli) : null,
			garansi_berakhir: body.garansi_berakhir
				? String(body.garansi_berakhir)
				: null,
		};

		await gqlServer(UPDATE_IT_ASSET_MUTATION, { input });
		return NextResponse.json({ success: true });
	} catch (error) {
		return handleErrorJson(
			error,
			"PUT IT Assets API Error",
			"Gagal memperbarui aset IT"
		);
	}
}

export async function DELETE(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const id = toInt(searchParams.get("id"));
		if (!id) {
			return NextResponse.json(
				{ error: "Asset ID is required" },
				{ status: 400 }
			);
		}

		await gqlServer(DELETE_IT_ASSET_MUTATION, { id });
		return NextResponse.json({ success: true });
	} catch (error) {
		return handleErrorJson(
			error,
			"DELETE IT Assets API Error",
			"Gagal menghapus aset IT"
		);
	}
}
