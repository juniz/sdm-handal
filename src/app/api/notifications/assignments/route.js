import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handleTicketError,
	parseJsonBody,
	ticketError,
	toInt,
} from "@/lib/ticket-proxy";

const ASSIGNMENT_NOTIFICATIONS_QUERY = `
	query AssignmentNotifications($limit: Int, $unreadOnly: Boolean) {
		assignmentNotifications(limit: $limit, unreadOnly: $unreadOnly) {
			notifications {
				assignment_id
				ticket_id
				assigned_date
				is_read
				no_ticket
				title
				description
				submission_date
				requester_name
				requester_department
				category_name
				priority_name
				priority_level
				current_status
				assigned_by_name
				time_ago
				is_urgent
			}
			unread_count
		}
	}
`;

const MARK_ASSIGNMENT_READ_MUTATION = `
	mutation MarkAssignmentNotificationRead($input: MarkAssignmentNotificationReadInput!) {
		markAssignmentNotificationRead(input: $input) {
			success
			message
		}
	}
`;

export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const rawLimit = searchParams.get("limit");
		const limit = rawLimit ? toInt(rawLimit) : 10;
		if (rawLimit && limit === undefined) {
			return ticketError("Parameter limit tidak valid");
		}
		const unreadOnly = searchParams.get("unread_only") === "true";

		const gqlData = await gqlServer(ASSIGNMENT_NOTIFICATIONS_QUERY, {
			limit,
			unreadOnly,
		});
		const result = gqlData?.assignmentNotifications || {
			notifications: [],
			unread_count: 0,
		};

		return NextResponse.json({
			status: "success",
			data: result,
		});
	} catch (error) {
		return handleTicketError(
			error,
			"Error fetching assignment notifications",
			"Gagal mengambil notifikasi assignment"
		);
	}
}

export async function PUT(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		const markAll = Boolean(body?.mark_all);
		const assignmentId =
			body?.assignment_id !== undefined && body?.assignment_id !== null
				? toInt(body.assignment_id)
				: undefined;

		if (!markAll && !assignmentId) {
			return ticketError("Assignment ID atau mark_all parameter harus diisi");
		}

		const gqlData = await gqlServer(MARK_ASSIGNMENT_READ_MUTATION, {
			input: markAll ? { mark_all: true } : { assignment_id: assignmentId },
		});

		return NextResponse.json({
			status: "success",
			message:
				gqlData?.markAssignmentNotificationRead?.message ||
				"Notifikasi berhasil ditandai sebagai sudah dibaca",
		});
	} catch (error) {
		return handleTicketError(
			error,
			"Error marking notification as read",
			"Gagal menandai notifikasi sebagai sudah dibaca"
		);
	}
}
