import { NextResponse } from "next/server";
import { handleRouteError, parseJsonBody, toInt } from "@/lib/pegawai-proxy";

export { parseJsonBody, toInt };

const TICKET_ERROR_OPTIONS = {
	unauthorizedBody: { status: "error", error: "Unauthorized" },
	badRequestBody: (msg) => ({ status: "error", error: msg }),
	forbiddenBody: (msg) => ({ status: "error", error: msg }),
	notFoundBody: (msg) => ({ status: "error", error: msg }),
	conflictBody: (msg) => ({ status: "error", error: msg }),
};

export function handleTicketError(error, context, fallbackMessage) {
	return handleRouteError(error, context, fallbackMessage, {
		...TICKET_ERROR_OPTIONS,
		fallbackBody: { status: "error", error: fallbackMessage },
	});
}

export function ticketError(message, status = 400) {
	return NextResponse.json({ status: "error", error: message }, { status });
}
