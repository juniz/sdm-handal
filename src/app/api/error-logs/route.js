import { NextResponse } from "next/server";
import {
	getClientIp,
	getOptionalAuthToken,
	gqlPublic,
	gqlServer,
} from "@/lib/gql-server";
import { handleRouteError, parseJsonBody, toInt } from "@/lib/pegawai-proxy";

const ALLOWED_SEVERITIES = new Set(["LOW", "MEDIUM", "HIGH", "CRITICAL"]);

const CREATE_ERROR_LOG_MUTATION = `
	mutation CreateErrorLog($input: CreateErrorLogInput!) {
		createErrorLog(input: $input) {
			success
			message
			log_id
		}
	}
`;

const ERROR_LOGS_QUERY = `
	query ErrorLogs($filter: ErrorLogsFilterInput) {
		errorLogs(filter: $filter) {
			success
			data {
				id
				user_id
				user_name
				error_type
				error_message
				page_url
				severity
				status
				component_name
				action_attempted
				timestamp
				ip_address
				browser_info
				device_info
			}
			pagination {
				current_page
				per_page
				total_records
				total_pages
			}
			statistics {
				critical
				high
				medium
				low
			}
		}
	}
`;

const UPDATE_ERROR_LOG_STATUS_MUTATION = `
	mutation UpdateErrorLogStatus($input: UpdateErrorLogStatusInput!) {
		updateErrorLogStatus(input: $input) {
			success
			message
		}
	}
`;

const ADMIN_ERROR_OPTIONS = {
	unauthorizedBody: { error: "Unauthorized" },
	forbiddenBody: (msg) => ({ error: msg }),
};

function sanitizeDeviceInfo(raw) {
	if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
	const info = {};
	for (const key of [
		"screenWidth",
		"screenHeight",
		"windowWidth",
		"windowHeight",
	]) {
		const n = toInt(raw[key]);
		if (n !== undefined && n >= 0 && n <= 100000) info[key] = n;
	}
	for (const key of ["cookieEnabled", "onLine"]) {
		if (typeof raw[key] === "boolean") info[key] = raw[key];
	}
	const stringLimits = {
		userAgent: 500,
		language: 50,
		platform: 100,
		url: 500,
		referrer: 500,
		timestamp: 100,
	};
	for (const [key, maxLen] of Object.entries(stringLimits)) {
		if (typeof raw[key] === "string" && raw[key]) {
			info[key] = raw[key].slice(0, maxLen);
		}
	}
	return Object.keys(info).length > 0 ? info : undefined;
}

// POST - Log new error
export async function POST(request) {
	try {
		const body = await parseJsonBody(request);
		if (!body || typeof body !== "object" || Array.isArray(body)) {
			return NextResponse.json(
				{ message: "Payload tidak valid" },
				{ status: 400 }
			);
		}

		const errorType =
			typeof body.error_type === "string" ? body.error_type.trim() : "";
		const errorMessage =
			typeof body.error_message === "string" ? body.error_message.trim() : "";

		if (!errorType || !errorMessage) {
			return NextResponse.json(
				{ message: "error_type dan error_message harus diisi" },
				{ status: 400 }
			);
		}

		const rawSeverity =
			typeof body.severity === "string"
				? body.severity.trim().toUpperCase()
				: "";
		const severity = ALLOWED_SEVERITIES.has(rawSeverity)
			? rawSeverity
			: "MEDIUM";

		const additionalObj =
			body.additional_data &&
			typeof body.additional_data === "object" &&
			!Array.isArray(body.additional_data)
				? body.additional_data
				: null;

		const deviceInfo = sanitizeDeviceInfo(
			body.device_info || additionalObj?.deviceInfo
		);
		const rawSessionId = body.session_id ?? additionalObj?.sessionId;
		const sessionId =
			typeof rawSessionId === "string" && rawSessionId.trim()
				? rawSessionId.trim().slice(0, 100)
				: undefined;

		let additionalDataStr;
		if (typeof body.additional_data === "string") {
			additionalDataStr = body.additional_data.slice(0, 10000);
		} else if (additionalObj) {
			additionalDataStr = JSON.stringify(additionalObj).slice(0, 10000);
		}

		const input = {
			error_type: errorType.slice(0, 255),
			error_message: errorMessage.slice(0, 10000),
			severity,
			...(typeof body.error_stack === "string"
				? { error_stack: body.error_stack.slice(0, 10000) }
				: {}),
			...(typeof body.page_url === "string"
				? { page_url: body.page_url.slice(0, 2048) }
				: {}),
			...(typeof body.component_name === "string"
				? { component_name: body.component_name.slice(0, 255) }
				: {}),
			...(typeof body.action_attempted === "string"
				? { action_attempted: body.action_attempted.slice(0, 500) }
				: {}),
			...(sessionId ? { session_id: sessionId } : {}),
			...(deviceInfo ? { device_info: deviceInfo } : {}),
			...(additionalDataStr !== undefined
				? { additional_data: additionalDataStr }
				: {}),
		};

		const token = await getOptionalAuthToken();
		const headers = {};
		const clientIp = getClientIp(request);
		if (clientIp) headers["x-forwarded-for"] = clientIp;
		const userAgent = request.headers.get("user-agent")?.trim();
		if (userAgent) headers["user-agent"] = userAgent;

		const gqlData = await gqlPublic(
			CREATE_ERROR_LOG_MUTATION,
			{ input },
			{ token, headers }
		);
		const result = gqlData?.createErrorLog;

		return NextResponse.json({
			success: Boolean(result?.success ?? true),
			message: result?.message || "Error log berhasil disimpan",
			...(result?.log_id != null ? { log_id: result.log_id } : {}),
		});
	} catch (error) {
		if (error?.status === 429) {
			return NextResponse.json(
				{ message: error.message },
				{
					status: 429,
					headers: { "Retry-After": String(error.retryAfterSeconds || 60) },
				}
			);
		}
		return handleRouteError(
			error,
			"Error saving error log",
			"Gagal menyimpan error log"
		);
	}
}

// GET - Fetch error logs (Admin only)
export async function GET(request) {
	try {
		const { searchParams } = new URL(request.url);
		const page = toInt(searchParams.get("page")) || 1;
		const limit = toInt(searchParams.get("limit")) || 20;
		const severity = searchParams.get("severity")?.trim().toUpperCase();
		const status = searchParams.get("status")?.trim().toUpperCase();
		const errorType = searchParams.get("error_type")?.trim();
		const dateFrom = searchParams.get("date_from")?.trim();
		const dateTo = searchParams.get("date_to")?.trim();

		const filter = {
			page,
			limit,
			...(severity ? { severity } : {}),
			...(status ? { status } : {}),
			...(errorType ? { error_type: errorType } : {}),
			...(dateFrom ? { date_from: dateFrom } : {}),
			...(dateTo ? { date_to: dateTo } : {}),
		};

		const gqlData = await gqlServer(ERROR_LOGS_QUERY, { filter });
		const result = gqlData?.errorLogs;

		return NextResponse.json({
			success: Boolean(result?.success ?? true),
			data: result?.data || [],
			pagination: result?.pagination || {
				current_page: page,
				per_page: limit,
				total_records: 0,
				total_pages: 0,
			},
			statistics: result?.statistics || {
				critical: 0,
				high: 0,
				medium: 0,
				low: 0,
			},
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error fetching error logs",
			"Gagal mengambil error logs",
			ADMIN_ERROR_OPTIONS
		);
	}
}

// PUT - Update error log status
export async function PUT(request) {
	try {
		const body = await parseJsonBody(request);
		if (!body || typeof body !== "object" || Array.isArray(body)) {
			return NextResponse.json(
				{ message: "Payload tidak valid" },
				{ status: 400 }
			);
		}

		const logId = toInt(body.log_id);
		const status =
			typeof body.status === "string" ? body.status.trim().toUpperCase() : "";

		if (!logId || !status) {
			return NextResponse.json(
				{ message: "log_id dan status harus diisi" },
				{ status: 400 }
			);
		}

		const resolutionNotes =
			typeof body.resolution_notes === "string" && body.resolution_notes.trim()
				? body.resolution_notes
				: undefined;
		const resolutionType =
			typeof body.resolution_type === "string" && body.resolution_type.trim()
				? body.resolution_type.trim().toUpperCase()
				: undefined;

		const gqlData = await gqlServer(UPDATE_ERROR_LOG_STATUS_MUTATION, {
			input: {
				log_id: logId,
				status,
				...(resolutionNotes !== undefined
					? { resolution_notes: resolutionNotes }
					: {}),
				...(resolutionType !== undefined
					? { resolution_type: resolutionType }
					: {}),
			},
		});
		const result = gqlData?.updateErrorLogStatus;

		return NextResponse.json({
			success: Boolean(result?.success ?? true),
			message: result?.message || "Status error log berhasil diupdate",
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error updating error log",
			"Gagal mengupdate error log",
			ADMIN_ERROR_OPTIONS
		);
	}
}
