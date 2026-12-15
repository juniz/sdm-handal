import { NextResponse } from "next/server";
import { handleRouteError, parseJsonBody, toInt } from "@/lib/pegawai-proxy";

export { parseJsonBody, toInt };

const ERROR_JSON_OPTIONS = {
	unauthorizedBody: { error: "Unauthorized" },
	badRequestBody: (msg) => ({ error: msg }),
	forbiddenBody: (msg) => ({ error: msg }),
	notFoundBody: (msg) => ({ error: msg }),
	conflictBody: (msg) => ({ error: msg }),
};

const LEAVE_ERROR_OPTIONS = {
	unauthorizedBody: { status: "error", message: "Unauthorized" },
	badRequestBody: (msg) => ({ status: "error", message: msg }),
	forbiddenBody: (msg) => ({ status: "error", message: msg }),
	notFoundBody: (msg) => ({ status: "error", message: msg }),
	conflictBody: (msg) => ({ status: "error", message: msg }),
};

const TUKAR_DINAS_ERROR_OPTIONS = {
	unauthorizedBody: { error: "Unauthorized" },
};

const DETEKSI_CUTI_ERROR_OPTIONS = {
	unauthorizedBody: { success: false, error: "Unauthorized" },
	badRequestBody: (msg) => ({ success: false, error: msg }),
	forbiddenBody: (msg) => ({ success: false, error: msg }),
	notFoundBody: (msg) => ({ success: false, error: msg }),
	conflictBody: (msg) => ({ success: false, error: msg }),
};

export function handleErrorJson(error, context, fallbackMessage) {
	return handleRouteError(error, context, fallbackMessage, {
		...ERROR_JSON_OPTIONS,
		fallbackBody: { error: fallbackMessage },
	});
}

export function handleLeaveError(error, context, fallbackMessage) {
	return handleRouteError(error, context, fallbackMessage, {
		...LEAVE_ERROR_OPTIONS,
		fallbackBody: { status: "error", message: fallbackMessage },
	});
}

export function handleTukarDinasError(error, context, fallbackMessage) {
	return handleRouteError(error, context, fallbackMessage, TUKAR_DINAS_ERROR_OPTIONS);
}

export function handleDeteksiCutiError(error, context, fallbackMessage = "Internal Server Error") {
	return handleRouteError(error, context, fallbackMessage, {
		...DETEKSI_CUTI_ERROR_OPTIONS,
		fallbackBody: { success: false, error: fallbackMessage },
	});
}

export function leaveError(message, status = 400) {
	return NextResponse.json({ status: "error", message }, { status });
}

export function parseLeavePagination(searchParams) {
	const rawPage = searchParams.get("page");
	const rawLimit = searchParams.get("limit");
	const page = rawPage ? toInt(rawPage) : 1;
	const limit = rawLimit ? toInt(rawLimit) : 10;

	if ((rawPage && page === undefined) || (rawLimit && limit === undefined)) {
		return { error: leaveError("Parameter paginasi tidak valid") };
	}
	return { page, limit };
}
