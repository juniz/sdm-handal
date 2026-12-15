import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { GQL_ENDPOINT } from "./gql-endpoint.js";

export class GqlServerError extends Error {
	constructor(message, status, retryAfterSeconds) {
		super(message);
		this.name = "GqlServerError";
		this.status = status;
		if (retryAfterSeconds !== undefined) {
			this.retryAfterSeconds = retryAfterSeconds;
		}
	}
}

/**
 * Read auth_token cookie or throw 401 GqlServerError.
 */
export async function requireAuthToken() {
	const cookieStore = await cookies();
	const token = cookieStore.get("auth_token")?.value;
	if (!token) {
		throw new GqlServerError("Unauthorized", 401);
	}
	return token;
}

/**
 * Read auth_token cookie if present, otherwise return null.
 */
export async function getOptionalAuthToken() {
	const cookieStore = await cookies();
	return cookieStore.get("auth_token")?.value || null;
}

/**
 * Extract client IP from x-forwarded-for (first entry) or x-real-ip.
 */
export function getClientIp(request) {
	const forwardedFor = request?.headers?.get?.("x-forwarded-for");
	const firstForwarded = forwardedFor ? forwardedFor.split(",")[0].trim() : "";
	if (firstForwarded) return firstForwarded;
	const realIp = request?.headers?.get?.("x-real-ip")?.trim();
	return realIp || null;
}

function extractErrorMessage(orig, msg, fallback) {
	return Array.isArray(orig?.message)
		? String(orig.message[0] || fallback)
		: String(orig?.message || msg || fallback);
}

function parseRetryAfter(first, res) {
	const extVal = Number(first?.extensions?.retryAfterSeconds);
	if (Number.isFinite(extVal) && extVal > 0) return extVal;
	const headerVal = Number(res?.headers?.get?.("retry-after"));
	if (Number.isFinite(headerVal) && headerVal > 0) return headerVal;
	return 60;
}

async function executeGql({
	query,
	variables = {},
	token = null,
	headers = {},
	preserveAuthMessage = false,
}) {
	const requestHeaders = {
		"Content-Type": "application/json",
		...headers,
	};
	if (token) {
		requestHeaders.Authorization = `Bearer ${token}`;
	}

	const res = await fetch(GQL_ENDPOINT, {
		method: "POST",
		headers: requestHeaders,
		body: JSON.stringify({ query, variables }),
	});

	const json = await res.json().catch(() => null);

	if (res.status === 401 && !preserveAuthMessage) {
		throw new GqlServerError("Unauthorized", 401);
	}

	if (json?.errors?.length) {
		const first = json.errors[0];
		const code = first?.extensions?.code;
		const orig = first?.extensions?.originalError;
		const origStatus = orig?.statusCode ?? first?.extensions?.status;
		const msg = String(first?.message || "");

		if (code === "TOO_MANY_REQUESTS" || origStatus === 429 || res.status === 429) {
			throw new GqlServerError(
				extractErrorMessage(
					orig,
					msg,
					"Terlalu banyak percobaan. Silakan coba lagi nanti."
				),
				429,
				parseRetryAfter(first, res)
			);
		}

		if (
			code === "UNAUTHENTICATED" ||
			origStatus === 401 ||
			/unauthorized/i.test(msg)
		) {
			throw new GqlServerError(
				preserveAuthMessage
					? extractErrorMessage(orig, msg, "Unauthorized")
					: "Unauthorized",
				401
			);
		}

		if (
			code === "BAD_USER_INPUT" ||
			origStatus === 400 ||
			orig?.error === "Bad Request"
		) {
			throw new GqlServerError(
				extractErrorMessage(orig, msg, "Permintaan tidak valid"),
				400
			);
		}

		if (
			code === "FORBIDDEN" ||
			origStatus === 403 ||
			orig?.error === "Forbidden"
		) {
			throw new GqlServerError(
				extractErrorMessage(orig, msg, "Akses ditolak"),
				403
			);
		}

		if (
			code === "NOT_FOUND" ||
			origStatus === 404 ||
			orig?.error === "Not Found"
		) {
			throw new GqlServerError(
				extractErrorMessage(orig, msg, "Data tidak ditemukan"),
				404
			);
		}

		if (
			code === "CONFLICT" ||
			origStatus === 409 ||
			orig?.error === "Conflict"
		) {
			throw new GqlServerError(
				extractErrorMessage(orig, msg, "Data sudah ada"),
				409
			);
		}

		throw new GqlServerError("Internal server error", 500);
	}

	if (!res.ok) {
		if (res.status === 401) {
			throw new GqlServerError("Unauthorized", 401);
		}
		if (res.status === 429) {
			throw new GqlServerError(
				"Terlalu banyak percobaan. Silakan coba lagi nanti.",
				429,
				parseRetryAfter(null, res)
			);
		}
		if (res.status === 400) {
			throw new GqlServerError("Permintaan tidak valid", 400);
		}
		if (res.status === 403) {
			throw new GqlServerError("Akses ditolak", 403);
		}
		if (res.status === 404) {
			throw new GqlServerError("Data tidak ditemukan", 404);
		}
		if (res.status === 409) {
			throw new GqlServerError("Data sudah ada", 409);
		}
		throw new GqlServerError("Internal server error", 500);
	}

	return json?.data;
}

/**
 * Execute an authenticated server-side GraphQL request using auth_token cookie.
 */
export async function gqlServer(query, variables = {}) {
	const token = await requireAuthToken();
	return executeGql({ query, variables, token });
}

/**
 * Execute a public or optional-auth server-side GraphQL request.
 */
export async function gqlPublic(query, variables = {}, options = {}) {
	return executeGql({
		query,
		variables,
		token: options.token || null,
		headers: options.headers,
		preserveAuthMessage: options.preserveAuthMessage ?? true,
	});
}

/**
 * Map GqlServerError / unexpected errors into legacy REST NextResponse payloads.
 */
export function gqlErrorResponse(error, fallbackMessage, options = {}) {
	if (error?.status === 401) {
		return NextResponse.json(
			options.unauthorizedBody || { message: "Unauthorized" },
			{ status: 401 }
		);
	}

	if (error?.status === 400) {
		const body = options.badRequestBody
			? options.badRequestBody(error.message)
			: { message: error.message };
		return NextResponse.json(body, { status: 400 });
	}

	if (error?.status === 403) {
		const body = options.forbiddenBody
			? options.forbiddenBody(error.message)
			: { message: error.message || "Akses ditolak" };
		return NextResponse.json(body, { status: 403 });
	}

	if (error?.status === 404) {
		const body = options.notFoundBody
			? options.notFoundBody(error.message)
			: { message: error.message };
		return NextResponse.json(body, { status: 404 });
	}

	if (error?.status === 409) {
		const body = options.conflictBody
			? options.conflictBody(error.message)
			: { message: error.message };
		return NextResponse.json(body, { status: 409 });
	}

	return NextResponse.json(
		options.fallbackBody || { message: fallbackMessage },
		{ status: 500 }
	);
}
