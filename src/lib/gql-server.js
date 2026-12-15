import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { GQL_ENDPOINT } from "./gql-endpoint.js";

export class GqlServerError extends Error {
	constructor(message, status) {
		super(message);
		this.name = "GqlServerError";
		this.status = status;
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
 * Execute an authenticated server-side GraphQL request using auth_token cookie.
 */
export async function gqlServer(query, variables = {}) {
	const token = await requireAuthToken();

	const res = await fetch(GQL_ENDPOINT, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${token}`,
		},
		body: JSON.stringify({ query, variables }),
	});

	const json = await res.json().catch(() => null);

	if (res.status === 401) {
		throw new GqlServerError("Unauthorized", 401);
	}

	if (json?.errors?.length) {
		const first = json.errors[0];
		const code = first?.extensions?.code;
		const orig = first?.extensions?.originalError;
		const origStatus = orig?.statusCode ?? first?.extensions?.status;
		const msg = String(first?.message || "");

		if (
			code === "UNAUTHENTICATED" ||
			origStatus === 401 ||
			/unauthorized/i.test(msg)
		) {
			throw new GqlServerError("Unauthorized", 401);
		}

		if (
			code === "BAD_USER_INPUT" ||
			origStatus === 400 ||
			orig?.error === "Bad Request"
		) {
			const badMsg = Array.isArray(orig?.message)
				? String(orig.message[0] || "Permintaan tidak valid")
				: String(orig?.message || msg || "Permintaan tidak valid");
			throw new GqlServerError(badMsg, 400);
		}

		throw new GqlServerError("Internal server error", 500);
	}

	if (!res.ok) {
		if (res.status === 400) {
			throw new GqlServerError("Permintaan tidak valid", 400);
		}
		throw new GqlServerError("Internal server error", 500);
	}

	return json?.data;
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

	return NextResponse.json(
		options.fallbackBody || { message: fallbackMessage },
		{ status: 500 }
	);
}
