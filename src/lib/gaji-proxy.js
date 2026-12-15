import { NextResponse } from "next/server";
import {
	handleRouteError,
	parseJsonBody,
	toFloat,
	toInt,
} from "@/lib/pegawai-proxy";

export { parseJsonBody, toFloat, toInt };

export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_UPLOAD_MULTIPART_OVERHEAD_BYTES = 64 * 1024; // 64 KB
export const MAX_UPLOAD_ROWS = 5000;

const GAJI_USER_ERROR_OPTIONS = {
	unauthorizedBody: { error: "Unauthorized" },
};

const GAJI_ADMIN_ERROR_OPTIONS = {
	badRequestBody: (msg) => ({ status: "error", message: msg }),
	forbiddenBody: (msg) => ({ status: "error", message: msg }),
	notFoundBody: (msg) => ({ status: "error", message: msg }),
	conflictBody: (msg) => ({ status: "error", message: msg }),
	fallbackBody: null,
};

export function handleGajiError(error, context, fallbackMessage) {
	return handleRouteError(error, context, fallbackMessage, GAJI_USER_ERROR_OPTIONS);
}

export function handleGajiAdminError(error, context, fallbackMessage) {
	return handleRouteError(error, context, fallbackMessage, {
		...GAJI_ADMIN_ERROR_OPTIONS,
		fallbackBody: { status: "error", message: fallbackMessage },
	});
}

export function gajiAdminError(message, status = 400) {
	return NextResponse.json({ status: "error", message }, { status });
}

export function isContentLengthTooLarge(
	contentLengthHeader,
	maxBytes = MAX_UPLOAD_SIZE_BYTES + MAX_UPLOAD_MULTIPART_OVERHEAD_BYTES
) {
	if (contentLengthHeader === null || contentLengthHeader === undefined || contentLengthHeader === "") {
		return false;
	}
	const parsed = Number(contentLengthHeader);
	return Number.isFinite(parsed) && parsed > maxBytes;
}

export function parseGajiAmount(raw) {
	if (typeof raw === "number") {
		return Number.isFinite(raw) && raw >= 0 ? raw : null;
	}
	if (typeof raw === "string") {
		const trimmed = raw.trim();
		if (!trimmed) return null;
		const parsed = Number(trimmed);
		return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
	}
	return null;
}

export function parseUploadGajiRows(data) {
	let startRow = 0;
	if (
		data[0] &&
		(data[0][0]?.toString().toLowerCase().includes("nik") ||
			data[0][1]?.toString().toLowerCase().includes("nama"))
	) {
		startRow = 1;
	}

	const rows = [];
	const invalidRows = [];

	for (let i = startRow; i < data.length; i++) {
		const row = data[i];
		if (!row || row.length < 4) {
			continue;
		}
		const totalGaji = parseGajiAmount(row[3]);
		if (totalGaji === null) {
			invalidRows.push(i + 1);
			continue;
		}
		rows.push({
			rowNumber: i + 1,
			nik: row[0]?.toString().trim() ?? "",
			nama: row[1]?.toString().trim() || undefined,
			jenis: row[2]?.toString().trim() ?? "",
			totalGaji,
		});
	}

	if (invalidRows.length > 0) {
		const listed = invalidRows.slice(0, 10).join(", ");
		const suffix = invalidRows.length > 10 ? ", dst." : "";
		return {
			rows: [],
			invalidRows,
			errorMessage: `Format gaji tidak valid pada baris: ${listed}${suffix}`,
		};
	}

	return { rows, invalidRows: [], errorMessage: null };
}

export const PENGGAJIAN_SETTINGS_GQL_FIELDS = `
	id
	karumkitNama
	karumkitPangkat
	karumkitNip
	bendaharaNama
	bendaharaPangkat
	bendaharaNip
	bpjsKesehatanNominal
	bpjsKetenagakerjaanNominal
	createdAt
	updatedAt
`;

export function mapPenggajianSettings(settings) {
	if (!settings) return null;
	return {
		id: settings.id ?? null,
		karumkit_nama: settings.karumkitNama,
		karumkit_pangkat: settings.karumkitPangkat ?? null,
		karumkit_nip: settings.karumkitNip,
		bendahara_nama: settings.bendaharaNama,
		bendahara_pangkat: settings.bendaharaPangkat ?? null,
		bendahara_nip: settings.bendaharaNip,
		bpjs_kesehatan_nominal: settings.bpjsKesehatanNominal ?? null,
		bpjs_ketenagakerjaan_nominal: settings.bpjsKetenagakerjaanNominal ?? null,
		created_at: settings.createdAt ?? null,
		updated_at: settings.updatedAt ?? null,
	};
}
