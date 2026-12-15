import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import { handleTicketError, ticketError, toInt } from "@/lib/ticket-proxy";

const TICKET_STATUS_HISTORY_DETAIL_QUERY = `
	query TicketStatusHistoryDetail($ticketId: Int!) {
		ticketStatusHistoryDetail(ticketId: $ticketId) {
			ticket_info {
				no_ticket
				title
				current_status
			}
			history {
				status_history_id
				ticket_id
				old_status
				new_status
				changed_by
				change_date
				change_date_relative
				old_status_name
				new_status_name
				changed_by_name
				changed_by_department
				old_status_display
				new_status_display
				status_change
			}
			total_changes
		}
	}
`;

export async function GET(request, props) {
	try {
		await requireAuthToken();

		const params = await props.params;
		const rawId = params?.id;
		const ticketId = toInt(rawId);
		if (!rawId || !ticketId || ticketId < 1) {
			return ticketError("Ticket ID harus diisi");
		}

		const gqlData = await gqlServer(TICKET_STATUS_HISTORY_DETAIL_QUERY, {
			ticketId,
		});

		return NextResponse.json({
			status: "success",
			data: gqlData?.ticketStatusHistoryDetail,
		});
	} catch (error) {
		return handleTicketError(
			error,
			"Error fetching ticket status history",
			"Gagal mengambil riwayat status ticket"
		);
	}
}
