import { NextResponse } from "next/server";
import { gqlServer, requireAuthToken } from "@/lib/gql-server";
import {
	handleTicketError,
	parseJsonBody,
	ticketError,
	toInt,
} from "@/lib/ticket-proxy";

const TICKETS_QUERY = `
	query Tickets($filter: TicketListFilterInput) {
		tickets(filter: $filter) {
			data {
				ticket_id
				no_ticket
				user_id
				category_id
				priority_id
				user_name
				departemen_name
				category_name
				priority_name
				priority_level
				title
				description
				submission_date
				resolved_date
				closed_date
				current_status
				notes_count
			}
			pagination {
				page
				limit
				total
				totalPages
			}
		}
	}
`;

const CREATE_TICKET_MUTATION = `
	mutation CreateTicket($input: CreateTicketInput!) {
		createTicket(input: $input) {
			ticket_id
			no_ticket
			message
		}
	}
`;

const UPDATE_TICKET_MUTATION = `
	mutation UpdateTicket($input: UpdateTicketInput!) {
		updateTicket(input: $input) {
			success
			message
		}
	}
`;

const DELETE_TICKET_MUTATION = `
	mutation DeleteTicket($ticketId: Int!) {
		deleteTicket(ticketId: $ticketId) {
			success
			message
		}
	}
`;

const CLOSE_TICKET_MUTATION = `
	mutation CloseTicket($input: CloseTicketInput!) {
		closeTicket(input: $input) {
			success
			message
		}
	}
`;

export async function GET(request) {
	try {
		await requireAuthToken();

		const { searchParams } = new URL(request.url);
		const rawPage = searchParams.get("page");
		const rawLimit = searchParams.get("limit");
		const page = toInt(rawPage) ?? 1;
		const limit = toInt(rawLimit) ?? 10;

		const filter = { page, limit };
		const userId = searchParams.get("user_id");
		const status = searchParams.get("status");
		const priority = searchParams.get("priority");
		const category = searchParams.get("category");
		const search = searchParams.get("search");
		const myTickets = searchParams.get("my_tickets");

		if (myTickets === "true") filter.my_tickets = true;
		if (userId) filter.user_id = userId;
		if (status) filter.status = status;
		if (priority) filter.priority = priority;
		if (category) filter.category = category;
		if (search) filter.search = search;

		const gqlData = await gqlServer(TICKETS_QUERY, { filter });
		const result = gqlData?.tickets;

		return NextResponse.json({
			status: "success",
			data: result?.data || [],
			pagination: result?.pagination || {
				page,
				limit,
				total: 0,
				totalPages: 0,
			},
		});
	} catch (error) {
		return handleTicketError(
			error,
			"Error fetching tickets",
			"Gagal mengambil data ticket"
		);
	}
}

export async function POST(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		if (!body || typeof body !== "object") {
			return ticketError("Semua field harus diisi");
		}

		const categoryId = toInt(body.category_id);
		const priorityId = toInt(body.priority_id);
		const title = typeof body.title === "string" ? body.title.trim() : "";
		const description =
			typeof body.description === "string" ? body.description.trim() : "";

		if (!categoryId || !priorityId || !title || !description) {
			return ticketError("Semua field harus diisi");
		}

		const gqlData = await gqlServer(CREATE_TICKET_MUTATION, {
			input: {
				category_id: categoryId,
				priority_id: priorityId,
				title,
				description,
			},
		});
		const result = gqlData?.createTicket;

		return NextResponse.json({
			status: "success",
			message: result?.message || "Ticket berhasil dibuat",
			data: {
				ticket_id: result?.ticket_id,
				no_ticket: result?.no_ticket,
			},
		});
	} catch (error) {
		return handleTicketError(
			error,
			"Error creating ticket",
			"Gagal membuat ticket"
		);
	}
}

export async function PUT(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		const ticketId = toInt(body?.ticket_id);
		if (!ticketId) {
			return ticketError("Ticket ID harus diisi");
		}

		const input = { ticket_id: ticketId };
		if (body.category_id !== undefined && body.category_id !== null && body.category_id !== "") {
			const categoryId = toInt(body.category_id);
			if (!categoryId) return ticketError("Kategori ticket tidak valid");
			input.category_id = categoryId;
		}
		if (body.priority_id !== undefined && body.priority_id !== null && body.priority_id !== "") {
			const priorityId = toInt(body.priority_id);
			if (!priorityId) return ticketError("Prioritas ticket tidak valid");
			input.priority_id = priorityId;
		}
		if (typeof body.title === "string" && body.title.trim()) {
			input.title = body.title.trim();
		}
		if (typeof body.description === "string" && body.description.trim()) {
			input.description = body.description.trim();
		}
		if (body.status_id !== undefined && body.status_id !== null && body.status_id !== "") {
			const statusId = toInt(body.status_id);
			if (!statusId) return ticketError("Status ticket tidak valid");
			input.status_id = statusId;
		}

		const gqlData = await gqlServer(UPDATE_TICKET_MUTATION, { input });

		return NextResponse.json({
			status: "success",
			message: gqlData?.updateTicket?.message || "Ticket berhasil diperbarui",
		});
	} catch (error) {
		return handleTicketError(
			error,
			"Error updating ticket",
			"Gagal memperbarui ticket"
		);
	}
}

export async function DELETE(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		const ticketId = toInt(body?.ticket_id);
		if (!ticketId) {
			return ticketError("Ticket ID harus diisi");
		}

		const gqlData = await gqlServer(DELETE_TICKET_MUTATION, { ticketId });

		return NextResponse.json({
			status: "success",
			message: gqlData?.deleteTicket?.message || "Ticket berhasil dihapus",
		});
	} catch (error) {
		return handleTicketError(
			error,
			"Error deleting ticket",
			"Gagal menghapus ticket"
		);
	}
}

export async function PATCH(request) {
	try {
		await requireAuthToken();

		const body = await parseJsonBody(request);
		const ticketId = toInt(body?.ticket_id);
		if (!ticketId) {
			return ticketError("Ticket ID harus diisi");
		}

		const input = { ticket_id: ticketId };
		if (typeof body.feedback === "string" && body.feedback.trim()) {
			input.feedback = body.feedback;
		}

		const gqlData = await gqlServer(CLOSE_TICKET_MUTATION, { input });

		return NextResponse.json({
			status: "success",
			message: gqlData?.closeTicket?.message || "Ticket berhasil ditutup",
		});
	} catch (error) {
		return handleTicketError(
			error,
			"Error closing ticket",
			"Gagal menutup ticket"
		);
	}
}
