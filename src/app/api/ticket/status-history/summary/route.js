import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import { handleTicketError } from "@/lib/ticket-proxy";

const TICKET_STATUS_HISTORY_SUMMARY_QUERY = `
	query TicketStatusHistorySummary($filter: TicketStatusHistorySummaryFilterInput) {
		ticketStatusHistorySummary(filter: $filter) {
			total_stats {
				total_status_changes
				total_tickets_with_changes
				total_users_making_changes
				first_change_date
				last_change_date
			}
			daily_stats {
				change_date
				total_changes
				unique_tickets
				unique_users
			}
			top_transitions {
				old_status
				new_status
				transition_count
				transition_label
			}
			top_users {
				changed_by
				user_name
				department_name
				total_changes
				unique_tickets_changed
			}
			recent_changes {
				status_history_id
				ticket_id
				no_ticket
				title
				old_status
				new_status
				changed_by
				changed_by_name
				change_date
				change_date_relative
				status_change
			}
		}
	}
`;

export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const dateFrom = searchParams.get("date_from");
		const dateTo = searchParams.get("date_to");
		const changedBy = searchParams.get("changed_by");

		const filter = {};
		if (dateFrom) filter.date_from = dateFrom;
		if (dateTo) filter.date_to = dateTo;
		if (changedBy) filter.changed_by = changedBy;

		const gqlData = await gqlServer(TICKET_STATUS_HISTORY_SUMMARY_QUERY, {
			filter,
		});

		return NextResponse.json({
			status: "success",
			data: gqlData?.ticketStatusHistorySummary,
		});
	} catch (error) {
		return handleTicketError(
			error,
			"Error fetching status history summary",
			"Gagal mengambil ringkasan riwayat status"
		);
	}
}
