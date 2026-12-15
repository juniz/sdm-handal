import { NextResponse } from "next/server";
import {
	handleRouteError,
	parseJsonBody,
	toFloat,
	toInt,
} from "@/lib/pegawai-proxy";

export { parseJsonBody, toFloat, toInt };

const PENILAIAN_ERROR_OPTIONS = {
	unauthorizedBody: { error: "Unauthorized" },
	badRequestBody: (msg) => ({ error: msg }),
	forbiddenBody: (msg) => ({ error: msg }),
	notFoundBody: (msg) => ({ error: msg }),
	conflictBody: (msg) => ({ error: msg }),
};

export function handlePenilaianError(error, context, fallbackMessage = "Internal Server Error") {
	return handleRouteError(error, context, fallbackMessage, {
		...PENILAIAN_ERROR_OPTIONS,
		fallbackBody: { error: fallbackMessage },
	});
}

export function handlePresentaseError(error, context, fallbackMessage) {
	return handleRouteError(error, context, fallbackMessage);
}

export function penilaianError(message, status = 400) {
	return NextResponse.json({ error: message }, { status });
}

export function presentaseError(message, status = 400) {
	return NextResponse.json({ message }, { status });
}
