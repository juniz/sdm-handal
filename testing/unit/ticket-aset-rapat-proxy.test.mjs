import test from "node:test";
import assert from "node:assert/strict";
import module from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");

const mockToken = "test-jwt-token";

const mockUrls = {
	"next/server":
		"data:text/javascript," +
		encodeURIComponent(`
		export class NextResponse {
			static json(body, init = {}) {
				return { status: init.status ?? 200, body, async json() { return body; } };
			}
		}
	`),
	"next/headers":
		"data:text/javascript," +
		encodeURIComponent(`
		export async function cookies() {
			return {
				get(name) {
					if (name === "auth_token" && globalThis.__TEST_AUTH_TOKEN__) {
						return { value: globalThis.__TEST_AUTH_TOKEN__ };
					}
					return undefined;
				},
			};
		}
	`),
};

module.registerHooks({
	resolve(specifier, context, nextResolve) {
		if (mockUrls[specifier]) {
			return { shortCircuit: true, url: mockUrls[specifier] };
		}
		if (specifier.startsWith("@/")) {
			const target = path.join(rootDir, "src", specifier.slice(2));
			const withExt = target.endsWith(".js") ? target : `${target}.js`;
			return { shortCircuit: true, url: pathToFileURL(withExt).href };
		}
		return nextResolve(specifier, context);
	},
});

const ticketRoute = await import("../../src/app/api/ticket/route.js");
const ticketNotesRoute = await import("../../src/app/api/ticket/notes/route.js");
const ticketHistoryRoute = await import(
	"../../src/app/api/ticket/[id]/status-history/route.js"
);
const ticketSummaryRoute = await import(
	"../../src/app/api/ticket/status-history/summary/route.js"
);
const notifAssignmentsRoute = await import(
	"../../src/app/api/notifications/assignments/route.js"
);
const itAssetsRoute = await import("../../src/app/api/it-assets/route.js");
const itAssetDashboardRoute = await import(
	"../../src/app/api/it-assets/dashboard/route.js"
);
const itAssetLoansRoute = await import(
	"../../src/app/api/it-assets/loans/route.js"
);
const rapatRoute = await import("../../src/app/api/rapat/route.js");

function withMockedEnv(token, fetchImpl, fn) {
	const originalFetch = globalThis.fetch;
	const calls = [];
	globalThis.__TEST_AUTH_TOKEN__ = token;
	globalThis.fetch = async (url, init) => {
		calls.push({
			url,
			method: init?.method,
			headers: init?.headers,
			body: init?.body ? JSON.parse(init.body) : null,
		});
		return fetchImpl(url, init, calls);
	};

	return Promise.resolve()
		.then(() => fn(calls))
		.finally(() => {
			globalThis.fetch = originalFetch;
			delete globalThis.__TEST_AUTH_TOKEN__;
		});
}

function jsonFetchResponse(payload, status = 200) {
	return {
		ok: status >= 200 && status < 300,
		status,
		async json() {
			return payload;
		},
	};
}

function gqlErrorPayload(
	statusCode,
	errorName,
	message,
	code = "INTERNAL_SERVER_ERROR"
) {
	return jsonFetchResponse({
		errors: [
			{
				message,
				extensions: {
					code,
					originalError: { statusCode, error: errorName, message },
				},
			},
		],
	});
}

function makeJsonReq(url, method, body) {
	return new Request(url, {
		method,
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
}

test("ticket GET/POST/PUT/DELETE/PATCH require auth, proxy GraphQL, and preserve {status, data, pagination, message, error}", async () => {
	await withMockedEnv(null, async () => jsonFetchResponse({}), async (calls) => {
		const res = await ticketRoute.GET(new Request("http://localhost/api/ticket"));
		assert.equal(res.status, 401);
		assert.deepEqual(res.body, { status: "error", error: "Unauthorized" });
		assert.equal(calls.length, 0);
	});

	const ticketSample = {
		ticket_id: 101,
		no_ticket: "TKT-20261215-0001",
		user_id: "1001",
		category_id: 2,
		priority_id: 3,
		user_name: "Siti",
		departemen_name: "IGD",
		category_name: "Jaringan",
		priority_name: "High",
		priority_level: 3,
		title: "WiFi putus",
		description: "Tidak bisa konek",
		submission_date: "15 Desember 2026 09:00",
		resolved_date: null,
		closed_date: null,
		current_status: "Open",
		notes_count: 1,
	};

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					tickets: {
						data: [ticketSample],
						pagination: { page: 2, limit: 12, total: 13, totalPages: 2 },
					},
				},
			}),
		async (calls) => {
			const res = await ticketRoute.GET(
				new Request(
					"http://localhost/api/ticket?my_tickets=true&status=Open&priority=High&category=Jaringan&search=WiFi&page=2&limit=12"
				)
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				data: [ticketSample],
				pagination: { page: 2, limit: 12, total: 13, totalPages: 2 },
			});
			assert.deepEqual(calls[0].body.variables, {
				filter: {
					page: 2,
					limit: 12,
					my_tickets: true,
					status: "Open",
					priority: "High",
					category: "Jaringan",
					search: "WiFi",
				},
			});
		}
	);

	await withMockedEnv(mockToken, async () => jsonFetchResponse({}), async (calls) => {
		const res = await ticketRoute.POST(
			makeJsonReq("http://localhost/api/ticket", "POST", {
				category_id: 1,
				title: "Kosong",
			})
		);
		assert.equal(res.status, 400);
		assert.deepEqual(res.body, {
			status: "error",
			error: "Semua field harus diisi",
		});
		assert.equal(calls.length, 0);
	});

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					createTicket: {
						ticket_id: 102,
						no_ticket: "TKT-20261215-0002",
						message: "Ticket berhasil dibuat",
					},
				},
			}),
		async (calls) => {
			const res = await ticketRoute.POST(
				makeJsonReq("http://localhost/api/ticket", "POST", {
					user_id: "9999",
					departement_id: "IT",
					category_id: "2",
					priority_id: "3",
					title: "Printer macet",
					description: "Paper jam",
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				message: "Ticket berhasil dibuat",
				data: { ticket_id: 102, no_ticket: "TKT-20261215-0002" },
			});
			assert.deepEqual(calls[0].body.variables.input, {
				category_id: 2,
				priority_id: 3,
				title: "Printer macet",
				description: "Paper jam",
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			gqlErrorPayload(
				403,
				"Forbidden",
				"Anda tidak memiliki akses untuk mengedit ticket ini",
				"FORBIDDEN"
			),
		async () => {
			const res = await ticketRoute.PUT(
				makeJsonReq("http://localhost/api/ticket", "PUT", {
					ticket_id: 101,
					title: "Edit",
				})
			);
			assert.equal(res.status, 403);
			assert.deepEqual(res.body, {
				status: "error",
				error: "Anda tidak memiliki akses untuk mengedit ticket ini",
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: { updateTicket: { success: true, message: "Ticket berhasil diperbarui" } },
			}),
		async (calls) => {
			const res = await ticketRoute.PUT(
				makeJsonReq("http://localhost/api/ticket", "PUT", {
					ticket_id: 101,
					category_id: "4",
					priority_id: 2,
					title: " Baru ",
					description: " Desc ",
					status_id: 5,
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				message: "Ticket berhasil diperbarui",
			});
			assert.deepEqual(calls[0].body.variables.input, {
				ticket_id: 101,
				category_id: 4,
				priority_id: 2,
				title: "Baru",
				description: "Desc",
				status_id: 5,
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorPayload(404, "Not Found", "Ticket tidak ditemukan", "NOT_FOUND"),
		async () => {
			const res = await ticketRoute.DELETE(
				makeJsonReq("http://localhost/api/ticket", "DELETE", { ticket_id: 999 })
			);
			assert.equal(res.status, 404);
			assert.deepEqual(res.body, { status: "error", error: "Ticket tidak ditemukan" });
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: { deleteTicket: { success: true, message: "Ticket berhasil dihapus" } },
			}),
		async (calls) => {
			const res = await ticketRoute.DELETE(
				makeJsonReq("http://localhost/api/ticket", "DELETE", { ticket_id: 101 })
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				message: "Ticket berhasil dihapus",
			});
			assert.deepEqual(calls[0].body.variables, { ticketId: 101 });
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			gqlErrorPayload(
				400,
				"Bad Request",
				"Ticket hanya dapat ditutup jika statusnya sudah 'Resolved'",
				"BAD_USER_INPUT"
			),
		async () => {
			const res = await ticketRoute.PATCH(
				makeJsonReq("http://localhost/api/ticket", "PATCH", {
					ticket_id: 101,
					feedback: "Mantap",
				})
			);
			assert.equal(res.status, 400);
			assert.deepEqual(res.body, {
				status: "error",
				error: "Ticket hanya dapat ditutup jika statusnya sudah 'Resolved'",
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: { closeTicket: { success: true, message: "Ticket berhasil ditutup" } },
			}),
		async (calls) => {
			const res = await ticketRoute.PATCH(
				makeJsonReq("http://localhost/api/ticket", "PATCH", {
					ticket_id: 101,
					feedback: "Sudah beres",
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				message: "Ticket berhasil ditutup",
			});
			assert.deepEqual(calls[0].body.variables.input, {
				ticket_id: 101,
				feedback: "Sudah beres",
			});
		}
	);
});

test("ticket/notes, ticket/[id]/status-history, and ticket/status-history/summary proxy GraphQL and preserve shapes + errors", async () => {
	const notesData = {
		notes: [
			{
				note_id: 1,
				note: "Sedang dicek",
				note_type: "status_update",
				created_date: "15 Desember 2026 09:30",
				created_date_relative: "5 menit yang lalu",
				created_by: "2001",
				created_by_name: "Teknisi IT",
			},
		],
		grouped_notes: {
			status_update: [],
			feedback: [],
			general: [],
			assignment: [],
			resolution: [],
		},
		total: 1,
		access_level: "owner",
	};

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { ticketNotesDetail: notesData } }),
		async (calls) => {
			const res = await ticketNotesRoute.GET(
				new Request("http://localhost/api/ticket/notes?ticket_id=101")
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, { status: "success", data: notesData });
			assert.deepEqual(calls[0].body.variables, { ticketId: 101 });
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			gqlErrorPayload(
				403,
				"Forbidden",
				"Anda tidak memiliki akses untuk melihat notes ticket ini",
				"FORBIDDEN"
			),
		async () => {
			const res = await ticketNotesRoute.GET(
				new Request("http://localhost/api/ticket/notes?ticket_id=101")
			);
			assert.equal(res.status, 403);
			assert.deepEqual(res.body, {
				status: "error",
				error: "Anda tidak memiliki akses untuk melihat notes ticket ini",
			});
		}
	);

	const historyData = {
		ticket_info: {
			no_ticket: "TKT-20261215-0001",
			title: "WiFi putus",
			current_status: "In Progress",
		},
		history: [
			{
				status_history_id: 10,
				ticket_id: 101,
				old_status: 1,
				new_status: 2,
				changed_by: "2001",
				change_date: "15 Desember 2026 09:30:00",
				change_date_relative: "5 menit yang lalu",
				old_status_name: "Open",
				new_status_name: "In Progress",
				changed_by_name: "Teknisi IT",
				changed_by_department: "IT",
				old_status_display: "Open",
				new_status_display: "In Progress",
				status_change: "Open → In Progress",
			},
		],
		total_changes: 1,
	};

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({ data: { ticketStatusHistoryDetail: historyData } }),
		async (calls) => {
			const res = await ticketHistoryRoute.GET(
				new Request("http://localhost/api/ticket/101/status-history"),
				{ params: Promise.resolve({ id: "101" }) }
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, { status: "success", data: historyData });
			assert.deepEqual(calls[0].body.variables, { ticketId: 101 });
		}
	);

	await withMockedEnv(mockToken, async () => jsonFetchResponse({}), async (calls) => {
		const res = await ticketHistoryRoute.GET(
			new Request("http://localhost/api/ticket/abc/status-history"),
			{ params: Promise.resolve({ id: "abc" }) }
		);
		assert.equal(res.status, 400);
		assert.deepEqual(res.body, { status: "error", error: "Ticket ID harus diisi" });
		assert.equal(calls.length, 0);
	});

	const summaryData = {
		total_stats: {
			total_status_changes: 3,
			total_tickets_with_changes: 2,
			total_users_making_changes: 1,
			first_change_date: "01 Des 2026 08:00",
			last_change_date: "15 Des 2026 10:00",
		},
		daily_stats: [],
		top_transitions: [],
		top_users: [],
		recent_changes: [],
	};

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({ data: { ticketStatusHistorySummary: summaryData } }),
		async (calls) => {
			const res = await ticketSummaryRoute.GET(
				new Request(
					"http://localhost/api/ticket/status-history/summary?date_from=2026-12-01&date_to=2026-12-15&changed_by=2001"
				)
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, { status: "success", data: summaryData });
			assert.deepEqual(calls[0].body.variables, {
				filter: {
					date_from: "2026-12-01",
					date_to: "2026-12-15",
					changed_by: "2001",
				},
			});
		}
	);
});

test("notifications/assignments GET/PUT proxy GraphQL and preserve shapes", async () => {
	const notifData = {
		notifications: [
			{
				assignment_id: 5,
				ticket_id: 101,
				assigned_date: "15 Desember 2026 09:00",
				is_read: false,
				no_ticket: "TKT-20261215-0001",
				title: "WiFi putus",
				description: "Tidak bisa konek",
				submission_date: "15 Desember 2026 08:50",
				requester_name: "Siti",
				requester_department: "IGD",
				category_name: "Jaringan",
				priority_name: "High",
				priority_level: 4,
				current_status: "Assigned",
				assigned_by_name: "Lead IT",
				time_ago: "10 menit yang lalu",
				is_urgent: true,
			},
		],
		unread_count: 1,
	};

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({ data: { assignmentNotifications: notifData } }),
		async (calls) => {
			const res = await notifAssignmentsRoute.GET(
				new Request(
					"http://localhost/api/notifications/assignments?limit=5&unread_only=true"
				)
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, { status: "success", data: notifData });
			assert.deepEqual(calls[0].body.variables, { limit: 5, unreadOnly: true });
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					markAssignmentNotificationRead: {
						success: true,
						message: "Notifikasi berhasil ditandai sebagai sudah dibaca",
					},
				},
			}),
		async (calls) => {
			const res = await notifAssignmentsRoute.PUT(
				makeJsonReq("http://localhost/api/notifications/assignments", "PUT", {
					assignment_id: 5,
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				message: "Notifikasi berhasil ditandai sebagai sudah dibaca",
			});
			assert.deepEqual(calls[0].body.variables, {
				input: { assignment_id: 5 },
			});
		}
	);

	await withMockedEnv(mockToken, async () => jsonFetchResponse({}), async (calls) => {
		const res = await notifAssignmentsRoute.PUT(
			makeJsonReq("http://localhost/api/notifications/assignments", "PUT", {})
		);
		assert.equal(res.status, 400);
		assert.deepEqual(res.body, {
			status: "error",
			error: "Assignment ID atau mark_all parameter harus diisi",
		});
		assert.equal(calls.length, 0);
	});
});

test("it-assets GET/POST/PUT/DELETE and it-assets/dashboard preserve shapes, 201, and 403 'Akses ditolak'", async () => {
	await withMockedEnv(
		mockToken,
		async () => gqlErrorPayload(403, "Forbidden", "Akses ditolak", "FORBIDDEN"),
		async () => {
			const res = await itAssetsRoute.GET(
				new Request("http://localhost/api/it-assets")
			);
			assert.equal(res.status, 403);
			assert.deepEqual(res.body, { error: "Akses ditolak" });
		}
	);

	const assetRows = [
		{
			id: 1,
			serial_id: "SN-001",
			nama: "ThinkPad X1",
			jenis: "Laptop",
			vendor: "Lenovo",
			tanggal_beli: "2026-01-10",
			garansi_berakhir: null,
			status: "Tersedia",
			kondisi: "Baik",
			lokasi_departemen_id: "IT",
			nama_departemen: "IT",
			created_at: "2026-01-10T00:00:00.000Z",
			updated_at: "2026-01-10T00:00:00.000Z",
		},
	];

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { itAssets: assetRows } }),
		async (calls) => {
			const res = await itAssetsRoute.GET(
				new Request("http://localhost/api/it-assets?search=Think&status=Tersedia")
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, assetRows);
			assert.deepEqual(calls[0].body.variables, {
				filter: { search: "Think", status: "Tersedia" },
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { createItAsset: { success: true, id: 12 } } }),
		async (calls) => {
			const res = await itAssetsRoute.POST(
				makeJsonReq("http://localhost/api/it-assets", "POST", {
					nama: "Printer Epson",
					jenis: "Printer",
					serial_id: "PRN-01",
					user_id: 99,
				})
			);
			assert.equal(res.status, 201);
			assert.deepEqual(res.body, { success: true, id: 12 });
			assert.equal("user_id" in calls[0].body.variables.input, false);
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { updateItAsset: { success: true } } }),
		async (calls) => {
			const res = await itAssetsRoute.PUT(
				makeJsonReq("http://localhost/api/it-assets", "PUT", {
					id: 12,
					nama: "Printer Epson L3210",
					jenis: "Printer",
					status: "Tersedia",
					kondisi: "Baik",
					user_id: 99,
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, { success: true });
			assert.equal("user_id" in calls[0].body.variables.input, false);
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorPayload(409, "Conflict", "Serial ID duplikat", "CONFLICT"),
		async () => {
			const res = await itAssetsRoute.POST(
				makeJsonReq("http://localhost/api/it-assets", "POST", {
					nama: "Laptop",
					jenis: "Laptop",
				})
			);
			assert.equal(res.status, 409);
			assert.deepEqual(res.body, { error: "Serial ID duplikat" });
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { deleteItAsset: { success: true } } }),
		async (calls) => {
			const res = await itAssetsRoute.DELETE(
				new Request("http://localhost/api/it-assets?id=12", { method: "DELETE" })
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, { success: true });
			assert.deepEqual(calls[0].body.variables, { id: 12 });
		}
	);

	const stats = {
		totalAssets: 10,
		available: 6,
		borrowed: 2,
		maintenance: 1,
		broken: 1,
		overdueLoans: 0,
		warrantyExpiring: 0,
	};
	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { itAssetDashboard: stats } }),
		async () => {
			const res = await itAssetDashboardRoute.GET();
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, stats);
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorPayload(403, "Forbidden", "Akses ditolak", "FORBIDDEN"),
		async () => {
			const res = await itAssetDashboardRoute.GET();
			assert.equal(res.status, 403);
			assert.deepEqual(res.body, { error: "Akses ditolak" });
		}
	);
});

test("it-assets/loans routes self-service vs admin, ignores pegawai_id, strips forbidden POST fields, and maps 403", async () => {
	const loanRow = {
		id: 7,
		asset_id: null,
		pegawai_id: 10,
		jenis_aset_diminta: "Laptop",
		departemen_id: "IGD",
		tanggal_pinjam: "2026-12-15 09:00:00",
		tenggat_pengembalian: "2026-12-20 00:00:00",
		tanggal_kembali: null,
		tujuan_peminjaman: "Presentasi",
		kondisi_keluar: null,
		kondisi_kembali: null,
		status_peminjaman: "Menunggu Approval",
		alasan_penolakan: null,
		created_by: 10,
		received_by: null,
		created_at: "2026-12-15T02:00:00.000Z",
		updated_at: null,
		asset_nama: null,
		serial_id: null,
		jenis: null,
		pegawai_nama: "Siti",
		jabatan: "Perawat",
		departemen_nama: "IGD",
	};

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { myItAssetLoans: [loanRow] } }),
		async (calls) => {
			const res = await itAssetLoansRoute.GET(
				new Request(
					"http://localhost/api/it-assets/loans?pegawai_id=9999&status=Menunggu%20Approval"
				)
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, [loanRow]);
			assert.match(calls[0].body.query, /myItAssetLoans/);
			assert.deepEqual(calls[0].body.variables, {
				filter: { status: "Menunggu Approval" },
			});
			assert.equal("pegawai_id" in calls[0].body.variables.filter, false);
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { itAssetLoans: [loanRow] } }),
		async (calls) => {
			const res = await itAssetLoansRoute.GET(
				new Request("http://localhost/api/it-assets/loans")
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, [loanRow]);
			assert.match(calls[0].body.query, /itAssetLoans/);
			assert.deepEqual(calls[0].body.variables, { filter: {} });
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorPayload(403, "Forbidden", "Akses ditolak", "FORBIDDEN"),
		async () => {
			const res = await itAssetLoansRoute.GET(
				new Request("http://localhost/api/it-assets/loans")
			);
			assert.equal(res.status, 403);
			assert.deepEqual(res.body, { error: "Akses ditolak" });
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({ data: { createMyItAssetLoan: { success: true, id: 8 } } }),
		async (calls) => {
			const res = await itAssetLoansRoute.POST(
				makeJsonReq("http://localhost/api/it-assets/loans", "POST", {
					pegawai_id: 9999,
					asset_id: 55,
					status_peminjaman: "Aktif",
					created_by: 9999,
					departemen_id: "IT",
					jenis_aset_diminta: "Laptop",
					tujuan_peminjaman: "Rapat",
					tenggat_pengembalian: "2026-12-20",
				})
			);
			assert.equal(res.status, 201);
			assert.deepEqual(res.body, { success: true, id: 8 });
			assert.deepEqual(calls[0].body.variables.input, {
				jenis_aset_diminta: "Laptop",
				tujuan_peminjaman: "Rapat",
				tenggat_pengembalian: "2026-12-20",
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({ data: { processItAssetLoan: { success: true } } }),
		async (calls) => {
			const res = await itAssetLoansRoute.PUT(
				makeJsonReq("http://localhost/api/it-assets/loans", "PUT", {
					action: "APPROVE",
					loan_id: 7,
					asset_id: "12",
					kondisi_keluar: "Baik",
					user_id: 99,
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, { success: true });
			assert.deepEqual(calls[0].body.variables.input, {
				action: "APPROVE",
				loan_id: 7,
				asset_id: 12,
				kondisi_keluar: "Baik",
			});
		}
	);
});

test("rapat GET/POST/PUT/DELETE/PATCH omit limit when absent, force limit=5 for search_by_nama, and preserve IT 403", async () => {
	const rapatPayload = {
		data: [
			{
				id: 1,
				tanggal: "15 Desember 2026",
				rapat: "Rapat Koordinasi",
				nama: "Siti",
				instansi: "IGD",
				tanda_tangan: "data:image/png;base64,AAA",
				urutan: 1,
			},
		],
		metadata: {
			filter: {
				tanggal: "2026-12-15",
				nama_rapat: "",
				nama_peserta: "",
				isToday: true,
				search_by_nama: false,
				limit: 5000,
				total: 1,
			},
		},
	};

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { rapatList: rapatPayload } }),
		async (calls) => {
			const res = await rapatRoute.GET(
				new Request("http://localhost/api/rapat?tanggal=2026-12-15")
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, { status: "success", ...rapatPayload });
			assert.equal("limit" in calls[0].body.variables.filter, false);
			assert.deepEqual(calls[0].body.variables.filter, { tanggal: "2026-12-15" });
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { rapatList: rapatPayload } }),
		async (calls) => {
			const res = await rapatRoute.GET(
				new Request(
					"http://localhost/api/rapat?search_by_nama=true&nama_peserta=Siti"
				)
			);
			assert.equal(res.status, 200);
			assert.deepEqual(calls[0].body.variables.filter, {
				search_by_nama: true,
				limit: 5,
				nama_peserta: "Siti",
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					createRapat: {
						success: true,
						id: 99,
						message: "Data rapat berhasil ditambahkan",
					},
				},
			}),
		async (calls) => {
			const res = await rapatRoute.POST(
				makeJsonReq("http://localhost/api/rapat", "POST", {
					tanggal: "2026-12-15",
					rapat: "Rapat Mutu",
					nama: "Siti",
					instansi: "IGD",
					tanda_tangan: "data:image/png;base64,BBB",
					urutan: 1,
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				message: "Data rapat berhasil ditambahkan",
				data: { id: 99, insertId: 99 },
			});
			assert.equal(calls[0].body.variables.input.urutan, 1);
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					updateRapat: { success: true, message: "Data rapat berhasil diperbarui" },
				},
			}),
		async () => {
			const res = await rapatRoute.PUT(
				makeJsonReq("http://localhost/api/rapat", "PUT", {
					id: 99,
					tanggal: "2026-12-15",
					rapat: "Rapat Mutu",
					nama: "Siti",
					instansi: "IGD",
					urutan: 2,
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				message: "Data rapat berhasil diperbarui",
				data: { success: true },
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					deleteRapat: { success: true, message: "Data rapat berhasil dihapus" },
				},
			}),
		async (calls) => {
			const res = await rapatRoute.DELETE(
				makeJsonReq("http://localhost/api/rapat", "DELETE", { id: 99 })
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				message: "Data rapat berhasil dihapus",
				data: { success: true },
			});
			assert.deepEqual(calls[0].body.variables, { id: 99 });
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			gqlErrorPayload(
				403,
				"Forbidden",
				"Akses ditolak - Hanya untuk departemen IT",
				"FORBIDDEN"
			),
		async () => {
			const res = await rapatRoute.PATCH(
				makeJsonReq("http://localhost/api/rapat", "PATCH", {
					updates: [{ id: 1, urutan: 2 }],
				})
			);
			assert.equal(res.status, 403);
			assert.deepEqual(res.body, {
				error: "Akses ditolak - Hanya untuk departemen IT",
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					updateRapatUrutan: {
						success: true,
						message: "Urutan rapat berhasil diperbarui",
					},
				},
			}),
		async (calls) => {
			const res = await rapatRoute.PATCH(
				makeJsonReq("http://localhost/api/rapat", "PATCH", {
					updates: [
						{ id: 1, urutan: 0 },
						{ id: 2, urutan: 1 },
					],
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				message: "Urutan rapat berhasil diperbarui",
			});
			assert.deepEqual(calls[0].body.variables, {
				input: {
					updates: [
						{ id: 1, urutan: 0 },
						{ id: 2, urutan: 1 },
					],
				},
			});
		}
	);
});
