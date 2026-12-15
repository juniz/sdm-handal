import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import { handleTicketError, ticketError, toInt } from "@/lib/ticket-proxy";

const NOTE_FIELDS = `
	note_id
	note
	note_type
	created_date
	created_date_relative
	created_by
	created_by_name
`;

const TICKET_NOTES_DETAIL_QUERY = `
	query TicketNotesDetail($ticketId: Int!) {
		ticketNotesDetail(ticketId: $ticketId) {
			notes { ${NOTE_FIELDS} }
			grouped_notes {
				status_update { ${NOTE_FIELDS} }
				feedback { ${NOTE_FIELDS} }
				general { ${NOTE_FIELDS} }
				assignment { ${NOTE_FIELDS} }
				resolution { ${NOTE_FIELDS} }
			}
			total
			access_level
		}
	}
`;

export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const rawTicketId = searchParams.get("ticket_id");
		const ticketId = toInt(rawTicketId);
		if (!rawTicketId || !ticketId || ticketId < 1) {
			return ticketError("Ticket ID harus diisi");
		}

		const gqlData = await gqlServer(TICKET_NOTES_DETAIL_QUERY, { ticketId });

		return NextResponse.json({
			status: "success",
			data: gqlData?.ticketNotesDetail,
		});
	} catch (error) {
		return handleTicketError(
			error,
			"Error fetching ticket notes",
			"Gagal mengambil notes ticket"
		);
	}
}
