import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import { handleRouteError, parseJsonBody } from "@/lib/pegawai-proxy";

const SEND_ADMIN_PUSH_MUTATION = `
	mutation SendAdminPushNotification($input: SendAdminPushNotificationInput!) {
		sendAdminPushNotification(input: $input) {
			status
			message
			error
			notificationId
			recipients
		}
	}
`;

const PUSH_ERROR_OPTIONS = {
	unauthorizedBody: { status: "error", error: "Unauthorized" },
	badRequestBody: (msg) => ({ status: "error", error: msg }),
	forbiddenBody: (msg) => ({ status: "error", error: msg }),
	fallbackBody: { status: "error", error: "Internal server error" },
};

function pushError(error, status = 400) {
	return NextResponse.json({ status: "error", error }, { status });
}

export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body || typeof body !== "object" || Array.isArray(body)) {
			return pushError("Format request tidak valid");
		}

		const rawTargetType =
			typeof body.target_type === "string"
				? body.target_type.trim().toLowerCase()
				: "";
		if (
			rawTargetType !== "single" &&
			rawTargetType !== "department" &&
			rawTargetType !== "all"
		) {
			return pushError("target_type harus 'single', 'department', atau 'all'");
		}

		const title = typeof body.title === "string" ? body.title.trim() : "";
		const message = typeof body.message === "string" ? body.message.trim() : "";
		const externalId =
			typeof body.external_id === "string"
				? body.external_id.trim()
				: body.external_id != null
				? String(body.external_id).trim()
				: "";

		if (!title) return pushError("Judul notifikasi wajib diisi");
		if (!message) return pushError("Pesan notifikasi wajib diisi");
		if (rawTargetType === "single" && !externalId) {
			return pushError("external_id wajib diisi untuk target single");
		}

		const department =
			typeof body.department === "string" && body.department.trim()
				? body.department.trim()
				: undefined;
		const externalIds = Array.isArray(body.external_ids)
			? body.external_ids.map((v) => String(v).trim()).filter(Boolean)
			: undefined;
		const url =
			typeof body.url === "string" && body.url.trim()
				? body.url.trim()
				: undefined;

		const gqlData = await gqlServer(SEND_ADMIN_PUSH_MUTATION, {
			input: {
				target_type: rawTargetType.toUpperCase(),
				title,
				message,
				...(externalId ? { external_id: externalId } : {}),
				...(department ? { department } : {}),
				...(externalIds?.length ? { external_ids: externalIds } : {}),
				...(url ? { url } : {}),
			},
		});

		const result = gqlData?.sendAdminPushNotification;
		if (!result || result.status === "error") {
			return pushError(result?.error || "Failed to send notification", 400);
		}

		return NextResponse.json({
			status: "success",
			message: result.message || "Push notification berhasil dikirim",
			notificationId: result.notificationId ?? null,
			recipients: result.recipients ?? null,
			data: {
				id: result.notificationId ?? null,
				recipients: result.recipients ?? null,
			},
		});
	} catch (error) {
		return handleRouteError(
			error,
			"Error sending push notification",
			"Internal server error",
			PUSH_ERROR_OPTIONS
		);
	}
}
