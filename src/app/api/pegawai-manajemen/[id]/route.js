import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	PEGAWAI_BASE_GQL_FIELDS,
	handleRouteError,
	mapPegawaiBase,
	toInt,
} from "@/lib/pegawai-proxy";

const PEGAWAI_DETAIL_QUERY = `
	query GetPegawaiManajemenDetail($id: Int!) {
		pegawaiManajemenDetail(id: $id) {
			${PEGAWAI_BASE_GQL_FIELDS}
		}
	}
`;

// GET - Detail pegawai by ID
export async function GET(request, { params }) {
	try {
		await requireAuthToken();

		const { id: rawId } = await params;
		const id = toInt(rawId);
		if (!rawId || id === undefined || id < 1) {
			return NextResponse.json(
				{ message: "ID pegawai tidak valid" },
				{ status: 400 }
			);
		}

		const data = await gqlServer(PEGAWAI_DETAIL_QUERY, { id });
		const detail = data?.pegawaiManajemenDetail;
		if (!detail) {
			return NextResponse.json(
				{ message: "Pegawai tidak ditemukan" },
				{ status: 404 }
			);
		}

		return NextResponse.json({
			status: "success",
			data: mapPegawaiBase(detail),
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error fetching pegawai detail",
			"Terjadi kesalahan saat mengambil data pegawai"
		);
	}
}
