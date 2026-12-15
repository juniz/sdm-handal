import { NextResponse } from "next/server";
import path from "path";
import { getUser } from "@/lib/auth";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	MAX_UPLOAD_ROWS,
	MAX_UPLOAD_SIZE_BYTES,
	handleGajiError,
	isContentLengthTooLarge,
	parseUploadGajiRows,
	toInt,
} from "@/lib/gaji-proxy";

const UPLOAD_GAJI_MUTATION = `
	mutation UploadGajiExcel($input: UploadGajiInput!) {
		uploadGajiExcel(input: $input) {
			totalRecords
			successCount
			errorCount
			errors {
				row
				nik
				message
			}
			successRecords {
				nik
				nama
				jenis
				gaji
			}
		}
	}
`;

// POST - Upload Excel gaji (hanya untuk KEU)
export async function POST(request) {
	try {
		const user = await getUser();
		if (!user) {
			return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
		}

		if (isContentLengthTooLarge(request.headers?.get?.("content-length"))) {
			return NextResponse.json(
				{ message: "Ukuran file maksimal 5 MB" },
				{ status: 413 }
			);
		}

		const formData = await request.formData().catch(() => null);
		if (!formData) {
			return NextResponse.json(
				{ message: "Payload tidak valid" },
				{ status: 400 }
			);
		}

		const file = formData.get("file");
		const periodeTahun = toInt(formData.get("periode_tahun"));
		const periodeBulan = toInt(formData.get("periode_bulan"));

		if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
			return NextResponse.json(
				{ message: "File Excel harus diupload" },
				{ status: 400 }
			);
		}

		if (!periodeTahun || !periodeBulan) {
			return NextResponse.json(
				{ message: "Periode tahun dan bulan harus diisi" },
				{ status: 400 }
			);
		}

		if (periodeBulan < 1 || periodeBulan > 12) {
			return NextResponse.json(
				{ message: "Bulan harus antara 1-12" },
				{ status: 400 }
			);
		}

		const fileName = String(file.name || "");
		const fileExt = path.extname(fileName).toLowerCase();
		if (![".xlsx", ".xls"].includes(fileExt)) {
			return NextResponse.json(
				{ message: "File harus berformat Excel (.xlsx atau .xls)" },
				{ status: 400 }
			);
		}

		if (typeof file.size === "number" && file.size > MAX_UPLOAD_SIZE_BYTES) {
			return NextResponse.json(
				{ message: "Ukuran file maksimal 5 MB" },
				{ status: 400 }
			);
		}

		const bytes = await file.arrayBuffer();
		const buffer = Buffer.from(bytes);
		if (buffer.byteLength > MAX_UPLOAD_SIZE_BYTES) {
			return NextResponse.json(
				{ message: "Ukuran file maksimal 5 MB" },
				{ status: 400 }
			);
		}

		let XLSX;
		try {
			XLSX = await import("xlsx");
		} catch {
			return NextResponse.json(
				{
					message:
						"Library xlsx belum terinstall. Silakan jalankan: npm install xlsx",
				},
				{ status: 500 }
			);
		}

		const workbook = XLSX.read(buffer, {
			type: "buffer",
			sheetRows: MAX_UPLOAD_ROWS + 2,
		});
		const sheetName = workbook.SheetNames?.[0];
		const worksheet = sheetName ? workbook.Sheets?.[sheetName] : null;
		const data = worksheet ? XLSX.utils.sheet_to_json(worksheet, { header: 1 }) : [];

		if (!Array.isArray(data) || data.length === 0) {
			return NextResponse.json(
				{ message: "File Excel kosong" },
				{ status: 400 }
			);
		}

		if (data.length > MAX_UPLOAD_ROWS + 1) {
			return NextResponse.json(
				{ message: "Maksimal 5000 baris" },
				{ status: 400 }
			);
		}

		const { rows, errorMessage } = parseUploadGajiRows(data);
		if (errorMessage) {
			return NextResponse.json(
				{ message: errorMessage },
				{ status: 400 }
			);
		}

		if (rows.length === 0) {
			return NextResponse.json(
				{ message: "File Excel kosong" },
				{ status: 400 }
			);
		}

		await requireAuthToken();
		const gqlData = await gqlServer(UPLOAD_GAJI_MUTATION, {
			input: {
				periodeTahun,
				periodeBulan,
				fileName,
				rows,
			},
		});
		const result = gqlData?.uploadGajiExcel || {};

		return NextResponse.json({
			status: 200,
			message: "Upload selesai",
			data: {
				total_records: result.totalRecords ?? 0,
				success_count: result.successCount ?? 0,
				error_count: result.errorCount ?? 0,
				errors: result.errors || [],
				success_records: result.successRecords || [],
			},
		});
	} catch (error) {
		return handleGajiError(
			error,
			"Error uploading gaji",
			"Terjadi kesalahan saat mengupload gaji"
		);
	}
}
