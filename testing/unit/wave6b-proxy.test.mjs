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
				return {
					status: init.status ?? 200,
					headers: init.headers ?? {},
					body,
					async json() { return body; },
				};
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
				set(name, value, options) {
					if (Array.isArray(globalThis.__TEST_SET_COOKIES__)) {
						globalThis.__TEST_SET_COOKIES__.push({ name, value, options });
					}
				},
			};
		}
	`),
	jose:
		"data:text/javascript," +
		encodeURIComponent(`
		export async function jwtVerify() { return { payload: {} }; }
		export class SignJWT {}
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

const { gqlServer } = await import("../../src/lib/gql-server.js");
const loginRoute = await import("../../src/app/api/auth/login/route.js");
const authUserRoute = await import("../../src/app/api/auth/user/route.js");
const errorLogsRoute = await import("../../src/app/api/error-logs/route.js");
const securityLogsRoute = await import(
	"../../src/app/api/admin/security-logs/route.js"
);
const securityStatsRoute = await import(
	"../../src/app/api/admin/security-stats/route.js"
);
const suspiciousEmployeesRoute = await import(
	"../../src/app/api/admin/suspicious-employees/route.js"
);
const pushNotifRoute = await import(
	"../../src/app/api/admin/push-notification/route.js"
);
const igdDashboardRoute = await import(
	"../../src/app/api/igd/dashboard/route.js"
);
const rawatInapDashboardRoute = await import(
	"../../src/app/api/rawat-inap/dashboard/route.js"
);
const rawatJalanDashboardRoute = await import(
	"../../src/app/api/rawat-jalan/dashboard/route.js"
);

function withMockedEnv(token, fetchImpl, fn) {
	const originalFetch = globalThis.fetch;
	const originalConsoleLog = console.log;
	const originalConsoleError = console.error;
	const calls = [];
	const setCookies = [];
	const logs = [];

	globalThis.__TEST_AUTH_TOKEN__ = token;
	globalThis.__TEST_SET_COOKIES__ = setCookies;
	console.log = (...args) => logs.push(args.map(String).join(" "));
	console.error = (...args) => logs.push(args.map(String).join(" "));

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
		.then(() => fn({ calls, setCookies, logs }))
		.finally(() => {
			globalThis.fetch = originalFetch;
			console.log = originalConsoleLog;
			console.error = originalConsoleError;
			delete globalThis.__TEST_AUTH_TOKEN__;
			delete globalThis.__TEST_SET_COOKIES__;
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
	code = "INTERNAL_SERVER_ERROR",
	extraExtensions = {}
) {
	return jsonFetchResponse({
		errors: [
			{
				message,
				extensions: {
					code,
					...extraExtensions,
					...(statusCode != null
						? { originalError: { statusCode, error: errorName, message } }
						: {}),
				},
			},
		],
	});
}

function makeJsonReq(url, method, body, headers = {}) {
	return new Request(url, {
		method,
		headers: { "Content-Type": "application/json", ...headers },
		body: typeof body === "string" ? body : JSON.stringify(body),
	});
}

test("auth/login proxies loginSdm without Authorization, forwards client IP, sets cookie, and maps 429/400/401/403/500 without logging secrets", async () => {
	const userObj = {
		id: 101,
		username: "19900101",
		nama: "Budi Santoso",
		departemen: "IT",
		tmp_lahir: "Jakarta",
		tgl_lahir: "1990-01-01",
		alamat: "Jl. Sudirman",
		photo: "pages/pegawai/photo/budi.jpg",
	};

	// Success + x-forwarded-for first entry + cookie options + no Authorization
	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					loginSdm: {
						message: "Login berhasil",
						token: "signed-jwt-from-backend",
						user: userObj,
					},
				},
			}),
		async ({ calls, setCookies, logs }) => {
			const res = await loginRoute.POST(
				makeJsonReq(
					"http://localhost/api/auth/login",
					"POST",
					{
						nip: "19900101",
						password: "SuperSecretPassword!",
						turnstileToken: "ts-token-123",
					},
					{ "x-forwarded-for": "203.0.113.5, 10.0.0.1" }
				)
			);

			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				message: "Login berhasil",
				token: "signed-jwt-from-backend",
				user: userObj,
			});

			assert.equal(calls.length, 1);
			assert.equal(calls[0].headers.Authorization, undefined);
			assert.equal(calls[0].headers["x-forwarded-for"], "203.0.113.5");
			assert.deepEqual(calls[0].body.variables, {
				input: {
					nip: "19900101",
					password: "SuperSecretPassword!",
					turnstileToken: "ts-token-123",
				},
			});

			assert.equal(setCookies.length, 1);
			assert.equal(setCookies[0].name, "auth_token");
			assert.equal(setCookies[0].value, "signed-jwt-from-backend");
			assert.deepEqual(setCookies[0].options, {
				httpOnly: true,
				secure: process.env.NODE_ENV === "production",
				sameSite: "lax",
				path: "/",
				maxAge: 7 * 24 * 60 * 60,
			});
			assert.equal(logs.length, 0);
		}
	);

	// Fallback x-real-ip, and omit x-forwarded-for when absent
	await withMockedEnv(
		null,
		async () =>
			jsonFetchResponse({
				data: {
					loginSdm: {
						message: "Login berhasil",
						token: "tok",
						user: userObj,
					},
				},
			}),
		async ({ calls }) => {
			await loginRoute.POST(
				makeJsonReq(
					"http://localhost/api/auth/login",
					"POST",
					{ nip: "19900101", password: "pw", captchaToken: "cap-tok" },
					{ "x-real-ip": "198.51.100.7" }
				)
			);
			assert.equal(calls[0].headers["x-forwarded-for"], "198.51.100.7");
			assert.equal(calls[0].body.variables.input.turnstileToken, "cap-tok");

			await loginRoute.POST(
				makeJsonReq("http://localhost/api/auth/login", "POST", {
					nip: "19900101",
					password: "pw",
				})
			);
			assert.equal("x-forwarded-for" in calls[1].headers, false);
		}
	);

	// 429 rate limit + Retry-After header
	await withMockedEnv(
		null,
		async () =>
			gqlErrorPayload(
				null,
				null,
				"Terlalu banyak percobaan login gagal. Silakan coba lagi dalam 15 menit.",
				"TOO_MANY_REQUESTS",
				{ retryAfterSeconds: 875 }
			),
		async () => {
			const res = await loginRoute.POST(
				makeJsonReq("http://localhost/api/auth/login", "POST", {
					nip: "19900101",
					password: "wrong",
					turnstileToken: "ok",
				})
			);
			assert.equal(res.status, 429);
			assert.equal(res.headers["Retry-After"], "875");
			assert.deepEqual(res.body, {
				message:
					"Terlalu banyak percobaan login gagal. Silakan coba lagi dalam 15 menit.",
			});
		}
	);

	// 400 BAD_USER_INPUT
	await withMockedEnv(
		null,
		async () =>
			gqlErrorPayload(
				400,
				"Bad Request",
				"Format NIP tidak valid atau mengandung karakter dilarang",
				"BAD_USER_INPUT"
			),
		async () => {
			const res = await loginRoute.POST(
				makeJsonReq("http://localhost/api/auth/login", "POST", {
					nip: "bad<nip>",
					password: "pw",
				})
			);
			assert.equal(res.status, 400);
			assert.deepEqual(res.body, {
				message: "Format NIP tidak valid atau mengandung karakter dilarang",
			});
		}
	);

	// 403 FORBIDDEN (Turnstile failed)
	await withMockedEnv(
		null,
		async () =>
			gqlErrorPayload(
				403,
				"Forbidden",
				"Verifikasi keamanan (Turnstile) gagal",
				"FORBIDDEN"
			),
		async () => {
			const res = await loginRoute.POST(
				makeJsonReq("http://localhost/api/auth/login", "POST", {
					nip: "19900101",
					password: "pw",
					turnstileToken: "bad-ts",
				})
			);
			assert.equal(res.status, 403);
			assert.deepEqual(res.body, {
				message: "Verifikasi keamanan (Turnstile) gagal",
			});
		}
	);

	// 401 UNAUTHENTICATED preserves backend message (NOT "Unauthorized")
	await withMockedEnv(
		null,
		async () =>
			gqlErrorPayload(
				401,
				"Unauthorized",
				"NIP atau password salah",
				"UNAUTHENTICATED"
			),
		async () => {
			const res = await loginRoute.POST(
				makeJsonReq("http://localhost/api/auth/login", "POST", {
					nip: "19900101",
					password: "wrong-password",
					turnstileToken: "ok",
				})
			);
			assert.equal(res.status, 401);
			assert.deepEqual(res.body, { message: "NIP atau password salah" });
		}
	);

	// HTTP 401 + unknown GraphQL error code: gqlServer still throws 401 "Unauthorized"
	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse(
				{
					errors: [
						{
							message: "Weird backend auth error",
							extensions: { code: "WEIRD_CODE" },
						},
					],
				},
				401
			),
		async () => {
			await assert.rejects(
				() => gqlServer("query { ping }"),
				(err) => err?.status === 401 && err?.message === "Unauthorized"
			);
		}
	);

	// HTTP 401 + UNAUTHENTICATED errors on loginSdm preserves backend message; empty errors -> 401 "Unauthorized"
	await withMockedEnv(
		null,
		async () =>
			jsonFetchResponse(
				{
					errors: [
						{
							message: "NIP atau password salah",
							extensions: { code: "UNAUTHENTICATED" },
						},
					],
				},
				401
			),
		async () => {
			const res = await loginRoute.POST(
				makeJsonReq("http://localhost/api/auth/login", "POST", {
					nip: "19900101",
					password: "wrong-password",
					turnstileToken: "ok",
				})
			);
			assert.equal(res.status, 401);
			assert.deepEqual(res.body, { message: "NIP atau password salah" });
		}
	);

	await withMockedEnv(
		null,
		async () => jsonFetchResponse({ errors: [] }, 401),
		async () => {
			const res = await loginRoute.POST(
				makeJsonReq("http://localhost/api/auth/login", "POST", {
					nip: "19900101",
					password: "wrong-password",
					turnstileToken: "ok",
				})
			);
			assert.equal(res.status, 401);
			assert.deepEqual(res.body, { message: "Unauthorized" });
		}
	);

	// 500 internal error & network failure do not leak payload/secrets
	await withMockedEnv(
		null,
		async () => {
			throw new Error("ECONNREFUSED secret-stack");
		},
		async ({ logs }) => {
			const res = await loginRoute.POST(
				makeJsonReq("http://localhost/api/auth/login", "POST", {
					nip: "19900101",
					password: "SensitivePassword123",
					turnstileToken: "secret-ts",
				})
			);
			assert.equal(res.status, 500);
			assert.deepEqual(res.body, { message: "Terjadi kesalahan pada server" });
			const logStr = logs.join("\n");
			assert.equal(logStr.includes("SensitivePassword123"), false);
			assert.equal(logStr.includes("19900101"), false);
			assert.equal(logStr.includes("secret-stack"), false);
		}
	);

	// Invalid JSON payload -> 400
	await withMockedEnv(null, async () => jsonFetchResponse({}), async ({ calls }) => {
		const res = await loginRoute.POST(
			makeJsonReq("http://localhost/api/auth/login", "POST", "{bad-json")
		);
		assert.equal(res.status, 400);
		assert.deepEqual(res.body, { message: "Format payload JSON tidak valid" });
		assert.equal(calls.length, 0);
	});
});

test("auth/user GET proxies sdmCurrentUser, prefixes photo URL, and maps 401 without cookie or invalid token", async () => {
	const prevBaseUrl = process.env.NEXT_PUBLIC_BASE_IMAGE_URL;
	process.env.NEXT_PUBLIC_BASE_IMAGE_URL = "https://cdn.example.com/";

	try {
		await withMockedEnv(null, async () => jsonFetchResponse({}), async ({ calls }) => {
			const res = await authUserRoute.GET();
			assert.equal(res.status, 401);
			assert.deepEqual(res.body, { error: "Unauthorized" });
			assert.equal(calls.length, 0);
		});

		await withMockedEnv(
			"expired-token",
			async () =>
				gqlErrorPayload(401, "Unauthorized", "Unauthorized", "UNAUTHENTICATED"),
			async () => {
				const res = await authUserRoute.GET();
				assert.equal(res.status, 401);
				assert.deepEqual(res.body, { error: "Unauthorized" });
			}
		);

		const currentUser = {
			id: 101,
			username: "19900101",
			nama: "Budi Santoso",
			departemen: "IT",
			tmp_lahir: "Jakarta",
			tgl_lahir: "1990-01-01",
			alamat: "Jl. Sudirman",
			photo: "pages/pegawai/photo/budi.jpg",
			jabatan: "Staf IT",
			departemen_name: "Teknologi Informasi",
		};

		await withMockedEnv(
			mockToken,
			async () => jsonFetchResponse({ data: { sdmCurrentUser: currentUser } }),
			async ({ calls }) => {
				const res = await authUserRoute.GET();
				assert.equal(res.status, 200);
				assert.deepEqual(res.body, {
					user: {
						...currentUser,
						photo: "https://cdn.example.com/pages/pegawai/photo/budi.jpg",
					},
				});
				assert.equal(calls[0].headers.Authorization, `Bearer ${mockToken}`);
			}
		);
	} finally {
		if (prevBaseUrl === undefined) {
			delete process.env.NEXT_PUBLIC_BASE_IMAGE_URL;
		} else {
			process.env.NEXT_PUBLIC_BASE_IMAGE_URL = prevBaseUrl;
		}
	}
});

test("error-logs POST (anonymous & authenticated + DEBUG off) and GET/PUT (enum mapping, 401/403)", async () => {
	// POST without cookie: still calls backend without Authorization, forwards IP & UA, normalizes severity
	await withMockedEnv(
		null,
		async () =>
			jsonFetchResponse({
				data: {
					createErrorLog: {
						success: true,
						message: "Error log berhasil disimpan",
						log_id: 42,
					},
				},
			}),
		async ({ calls }) => {
			const res = await errorLogsRoute.POST(
				makeJsonReq(
					"http://localhost/api/error-logs",
					"POST",
					{
						error_type: "TypeError",
						error_message: "Cannot read properties of undefined",
						error_stack: "TypeError: sensitive stack trace",
						page_url: "/dashboard",
						severity: "high",
						component_name: "ErrorBoundary",
						action_attempted: "Render",
						additional_data: {
							sessionId: "sess-123",
							deviceInfo: {
								screenWidth: 1920,
								cookieEnabled: true,
								extraUnknownField: "should-be-stripped",
							},
						},
					},
					{
						"x-forwarded-for": "192.0.2.10, 10.0.0.2",
						"user-agent": "Mozilla/5.0 TestBrowser",
					}
				)
			);

			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				success: true,
				message: "Error log berhasil disimpan",
				log_id: 42,
			});

			assert.equal(calls.length, 1);
			assert.equal("Authorization" in calls[0].headers, false);
			assert.equal(calls[0].headers["x-forwarded-for"], "192.0.2.10");
			assert.equal(calls[0].headers["user-agent"], "Mozilla/5.0 TestBrowser");
			assert.equal(calls[0].body.variables.input.severity, "HIGH");
			assert.equal(calls[0].body.variables.input.session_id, "sess-123");
			assert.deepEqual(calls[0].body.variables.input.device_info, {
				screenWidth: 1920,
				cookieEnabled: true,
			});
			assert.equal(
				typeof calls[0].body.variables.input.additional_data,
				"string"
			);
		}
	);

	// POST with cookie sends Bearer token; backend DEBUG=false omits log_id when null
	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					createErrorLog: {
						success: true,
						message:
							"Error logging disabled. Set DEBUG=true to enable error logging.",
						log_id: null,
					},
				},
			}),
		async ({ calls }) => {
			const res = await errorLogsRoute.POST(
				makeJsonReq("http://localhost/api/error-logs", "POST", {
					error_type: "Test",
					error_message: "Msg",
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				success: true,
				message:
					"Error logging disabled. Set DEBUG=true to enable error logging.",
			});
			assert.equal(calls[0].headers.Authorization, `Bearer ${mockToken}`);
		}
	);

	// GET without cookie -> 401, with 403 ACL -> 403
	await withMockedEnv(null, async () => jsonFetchResponse({}), async ({ calls }) => {
		const res = await errorLogsRoute.GET(
			new Request("http://localhost/api/error-logs")
		);
		assert.equal(res.status, 401);
		assert.deepEqual(res.body, { error: "Unauthorized" });
		assert.equal(calls.length, 0);
	});

	await withMockedEnv(
		mockToken,
		async () =>
			gqlErrorPayload(403, "Forbidden", "Akses ditolak", "FORBIDDEN"),
		async () => {
			const res = await errorLogsRoute.GET(
				new Request("http://localhost/api/error-logs")
			);
			assert.equal(res.status, 403);
			assert.deepEqual(res.body, { error: "Akses ditolak" });
		}
	);

	// GET maps lowercase filters to uppercase GraphQL enums
	const logItem = {
		id: 5,
		user_id: "101",
		user_name: "Budi",
		error_type: "TypeError",
		error_message: "Oops",
		page_url: "/dashboard",
		severity: "CRITICAL",
		status: "NEW",
		component_name: "Table",
		action_attempted: "Load",
		timestamp: "2026-12-15T07:00:00.000Z",
		ip_address: "192.0.2.10",
		browser_info: null,
		device_info: null,
	};
	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					errorLogs: {
						success: true,
						data: [logItem],
						pagination: {
							current_page: 2,
							per_page: 10,
							total_records: 15,
							total_pages: 2,
						},
						statistics: { critical: 1, high: 0, medium: 0, low: 0 },
					},
				},
			}),
		async ({ calls }) => {
			const res = await errorLogsRoute.GET(
				new Request(
					"http://localhost/api/error-logs?page=2&limit=10&severity=critical&status=new&error_type=Type&date_from=2026-12-01&date_to=2026-12-15"
				)
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				success: true,
				data: [logItem],
				pagination: {
					current_page: 2,
					per_page: 10,
					total_records: 15,
					total_pages: 2,
				},
				statistics: { critical: 1, high: 0, medium: 0, low: 0 },
			});
			assert.deepEqual(calls[0].body.variables, {
				filter: {
					page: 2,
					limit: 10,
					severity: "CRITICAL",
					status: "NEW",
					error_type: "Type",
					date_from: "2026-12-01",
					date_to: "2026-12-15",
				},
			});
		}
	);

	// PUT maps enums uppercase and preserves success/error shapes
	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					updateErrorLogStatus: {
						success: true,
						message: "Status error log berhasil diupdate",
					},
				},
			}),
		async ({ calls }) => {
			const res = await errorLogsRoute.PUT(
				makeJsonReq("http://localhost/api/error-logs", "PUT", {
					log_id: "5",
					status: "resolved",
					resolution_notes: "Fixed null check",
					resolution_type: "fixed",
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				success: true,
				message: "Status error log berhasil diupdate",
			});
			assert.deepEqual(calls[0].body.variables, {
				input: {
					log_id: 5,
					status: "RESOLVED",
					resolution_notes: "Fixed null check",
					resolution_type: "FIXED",
				},
			});
		}
	);
});

test("admin/security-logs, security-stats, and suspicious-employees preserve shapes, enum mapping, nama field, and 401/403", async () => {
	// 401 & 403 checks
	for (const handler of [
		() => securityLogsRoute.GET(new Request("http://localhost/api/admin/security-logs")),
		() => securityStatsRoute.GET(new Request("http://localhost/api/admin/security-stats")),
		() =>
			suspiciousEmployeesRoute.GET(
				new Request("http://localhost/api/admin/suspicious-employees")
			),
	]) {
		await withMockedEnv(null, async () => jsonFetchResponse({}), async () => {
			const res = await handler();
			assert.equal(res.status, 401);
			assert.deepEqual(res.body, { error: "Unauthorized" });
		});

		await withMockedEnv(
			mockToken,
			async () =>
				gqlErrorPayload(
					403,
					"Forbidden",
					"Access denied. IT department only.",
					"FORBIDDEN"
				),
			async () => {
				const res = await handler();
				assert.equal(res.status, 403);
				assert.deepEqual(res.body, {
					error: "Access denied. IT department only.",
				});
			}
		);
	}

	// security-logs success + enum mapping
	const logRow = {
		id: 1,
		id_pegawai: "101",
		tanggal: "2026-12-15",
		action_type: "CHECKIN",
		confidence_level: 45,
		risk_level: "HIGH",
		warnings: '["Mock GPS"]',
		gps_accuracy: 15.5,
		latitude: -6.2,
		longitude: 106.8,
		device_info: "{}",
		created_at: "2026-12-15T01:00:00.000Z",
		updated_at: null,
		nama: "Budi",
		departemen: "IGD",
	};
	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					securityLogs: {
						success: true,
						data: [logRow],
						pagination: { total: 1, limit: 25, offset: 0, hasMore: false },
					},
				},
			}),
		async ({ calls }) => {
			const res = await securityLogsRoute.GET(
				new Request(
					"http://localhost/api/admin/security-logs?date=2026-12-15&risk=high&search=Budi&limit=25&offset=0&page=1&sortOrder=asc"
				)
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				success: true,
				data: [logRow],
				pagination: { total: 1, limit: 25, offset: 0, hasMore: false },
			});
			assert.equal("nama_lengkap" in res.body.data[0], false);
			assert.deepEqual(calls[0].body.variables, {
				filter: {
					date: "2026-12-15",
					risk: "HIGH",
					search: "Budi",
					limit: 25,
					offset: 0,
					page: 1,
					sortOrder: "ASC",
				},
			});
		}
	);

	// security-stats success
	const statsData = {
		tanggal: "2026-12-15",
		total_aktivitas: 10,
		total_checkin: 6,
		total_checkout: 4,
		high_risk: 2,
		medium_risk: 3,
		low_risk: 5,
		avg_confidence: 78.5,
		min_confidence: 30,
		max_confidence: 99,
		avg_gps_accuracy: 12.1,
		unique_employees: 6,
		weekly_trend: [],
		top_risk_locations: [],
		hourly_distribution: [],
	};
	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: { securityStats: { success: true, data: statsData } },
			}),
		async ({ calls }) => {
			const res = await securityStatsRoute.GET(
				new Request("http://localhost/api/admin/security-stats?date=2026-12-15")
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, { success: true, data: statsData });
			assert.deepEqual(calls[0].body.variables, { date: "2026-12-15" });
		}
	);

	// suspicious-employees success (nama kept as nama, no nama_lengkap)
	const suspiciousPayload = {
		success: true,
		data: [
			{
				id_pegawai: "101",
				nama: "Budi",
				departemen: "IGD",
				total_aktivitas: 8,
				high_risk_count: 3,
				medium_risk_count: 2,
				low_risk_count: 3,
				avg_confidence: 45,
				min_confidence: 20,
				max_confidence: 90,
				avg_gps_accuracy: 14,
				last_activity: "2026-12-15T01:00:00.000Z",
				first_activity: "2026-12-01T01:00:00.000Z",
				recent_risk_levels: ["HIGH"],
				activity_dates: ["2026-12-15"],
				detailed_warnings: [],
				risk_score: 98,
				threat_level: "CRITICAL",
				patterns: {
					frequent_high_risk: false,
					consistently_low_confidence: false,
					high_activity_volume: false,
					recent_escalation: true,
				},
			},
		],
		summary: {
			total_suspicious: 1,
			critical_threat: 1,
			high_threat: 0,
			medium_threat: 0,
			departments_affected: ["IGD"],
			avg_confidence_all: 45,
			total_high_risk_incidents: 3,
		},
		query_params: { days: 14, min_high_risk: 2, max_confidence: 55 },
	};
	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: { suspiciousEmployees: suspiciousPayload },
			}),
		async ({ calls }) => {
			const res = await suspiciousEmployeesRoute.GET(
				new Request(
					"http://localhost/api/admin/suspicious-employees?days=14&min_high_risk=2&max_confidence=55&limit=10&page=1"
				)
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, suspiciousPayload);
			assert.equal("nama_lengkap" in res.body.data[0], false);
			assert.deepEqual(calls[0].body.variables, {
				filter: {
					days: 14,
					min_high_risk: 2,
					max_confidence: 55,
					limit: 10,
					page: 1,
				},
			});
		}
	);
});

test("admin/push-notification POST validates, maps target_type enum, preserves page/DTO shape, and maps errors", async () => {
	await withMockedEnv(null, async () => jsonFetchResponse({}), async ({ calls }) => {
		const res = await pushNotifRoute.POST(
			makeJsonReq("http://localhost/api/admin/push-notification", "POST", {
				target_type: "all",
				title: "Hi",
				message: "Msg",
			})
		);
		assert.equal(res.status, 401);
		assert.deepEqual(res.body, { status: "error", error: "Unauthorized" });
		assert.equal(calls.length, 0);
	});

	await withMockedEnv(
		mockToken,
		async () =>
			gqlErrorPayload(403, "Forbidden", "Forbidden: Akses ditolak", "FORBIDDEN"),
		async () => {
			const res = await pushNotifRoute.POST(
				makeJsonReq("http://localhost/api/admin/push-notification", "POST", {
					target_type: "all",
					title: "Hi",
					message: "Msg",
				})
			);
			assert.equal(res.status, 403);
			assert.deepEqual(res.body, {
				status: "error",
				error: "Forbidden: Akses ditolak",
			});
		}
	);

	// Local validation for single without external_id
	await withMockedEnv(mockToken, async () => jsonFetchResponse({}), async ({ calls }) => {
		const res = await pushNotifRoute.POST(
			makeJsonReq("http://localhost/api/admin/push-notification", "POST", {
				target_type: "single",
				title: "Hi",
				message: "Msg",
			})
		);
		assert.equal(res.status, 400);
		assert.deepEqual(res.body, {
			status: "error",
			error: "external_id wajib diisi untuk target single",
		});
		assert.equal(calls.length, 0);
	});

	// Success mapping (department -> DEPARTMENT)
	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					sendAdminPushNotification: {
						status: "success",
						message: "Push notification berhasil dikirim",
						error: null,
						notificationId: "os-notif-123",
						recipients: 12,
					},
				},
			}),
		async ({ calls }) => {
			const res = await pushNotifRoute.POST(
				makeJsonReq("http://localhost/api/admin/push-notification", "POST", {
					target_type: "department",
					department: "IT",
					external_ids: ["1001", "1002"],
					title: " Pengumuman ",
					message: " Rapat jam 10 ",
					url: "/dashboard/rapat",
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				message: "Push notification berhasil dikirim",
				notificationId: "os-notif-123",
				recipients: 12,
				data: {
					id: "os-notif-123",
					recipients: 12,
				},
			});
			assert.deepEqual(calls[0].body.variables, {
				input: {
					target_type: "DEPARTMENT",
					title: "Pengumuman",
					message: "Rapat jam 10",
					department: "IT",
					external_ids: ["1001", "1002"],
					url: "/dashboard/rapat",
				},
			});
		}
	);

	// Push delivery failure returned as status="error" from backend -> HTTP 400
	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					sendAdminPushNotification: {
						status: "error",
						message: null,
						error: "Belum ada pegawai yang berlangganan/mengaktifkan notifikasi push.",
						notificationId: null,
						recipients: null,
					},
				},
			}),
		async () => {
			const res = await pushNotifRoute.POST(
				makeJsonReq("http://localhost/api/admin/push-notification", "POST", {
					target_type: "all",
					title: "Info",
					message: "Halo",
				})
			);
			assert.equal(res.status, 400);
			assert.deepEqual(res.body, {
				status: "error",
				error:
					"Belum ada pegawai yang berlangganan/mengaktifkan notifikasi push.",
			});
		}
	);
});

test("clinical dashboards (igd, rawat-inap, rawat-jalan) require auth, map params, and preserve response + 401/403 shapes", async () => {
	for (const handler of [
		() => igdDashboardRoute.GET(new Request("http://localhost/api/igd/dashboard")),
		() => rawatInapDashboardRoute.GET(),
		() =>
			rawatJalanDashboardRoute.GET(
				new Request("http://localhost/api/rawat-jalan/dashboard")
			),
	]) {
		await withMockedEnv(null, async () => jsonFetchResponse({}), async () => {
			const res = await handler();
			assert.equal(res.status, 401);
			assert.deepEqual(res.body, { error: "Unauthorized" });
		});

		await withMockedEnv(
			mockToken,
			async () => gqlErrorPayload(403, "Forbidden", "Akses ditolak", "FORBIDDEN"),
			async () => {
				const res = await handler();
				assert.equal(res.status, 403);
				assert.deepEqual(res.body, { error: "Akses ditolak" });
			}
		);
	}

	// IGD dashboard
	const igdData = {
		summary: {
			total_visits: 25,
			served_patients: 20,
			critical_patients: 2,
			avg_wait_time: 12,
			bed_occupancy: { total: 20, occupied: 10 },
			patient_satisfaction: { score: 4.5, respondents: 10 },
		},
		hourly_trend: [{ hour: 8, total: 5 }],
		daily_trend: [{ date: "2026-12-15", total: 25 }],
		top_diagnoses: [{ diagnosis: "Demam", total: 4 }],
		patient_status: [{ status: "Sudah", total: 20 }],
		last_updated: "2026-12-15T07:00:00.000Z",
	};
	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { igdDashboard: igdData } }),
		async ({ calls }) => {
			const res = await igdDashboardRoute.GET(
				new Request(
					"http://localhost/api/igd/dashboard?date=2026-12-15&shift=Pagi"
				)
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, igdData);
			assert.deepEqual(calls[0].body.variables, {
				input: { date: "2026-12-15", shift: "PAGI" },
			});
		}
	);

	// Rawat Inap dashboard
	const ranapData = {
		patients: [],
		hourly_stats: [],
		daily_stats: [],
		comparison: {
			admissions_today: 3,
			admissions_yesterday: 2,
			discharges_today: 1,
			discharges_yesterday: 4,
			total_active: 18,
		},
		last_updated: "2026-12-15T07:00:00.000Z",
	};
	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { rawatInapDashboard: ranapData } }),
		async ({ calls }) => {
			const res = await rawatInapDashboardRoute.GET();
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, ranapData);
			assert.deepEqual(calls[0].body.variables, {});
		}
	);

	// Rawat Jalan dashboard: repeated poli params and comma-separated poli
	const ralanData = {
		all_poli: [{ kd_poli: "INT", nm_poli: "Penyakit Dalam" }],
		summary: {
			total_visits: 40,
			served_patients: 35,
			cancelled_patients: 2,
			total_revenue: 1500000,
		},
		trend: [{ date: "2026-12-15", total: 40 }],
		top_poli: [{ nm_poli: "Penyakit Dalam", total: 20 }],
		top_doctors: [{ nm_dokter: "dr. Andi", total: 15 }],
		patient_type: [{ stts_daftar: "Lama", total: 30 }],
		guarantor: [{ penjamin: "BPJS", total: 28 }],
		last_updated: "2026-12-15T07:00:00.000Z",
	};
	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { rawatJalanDashboard: ralanData } }),
		async ({ calls }) => {
			const res = await rawatJalanDashboardRoute.GET(
				new Request(
					"http://localhost/api/rawat-jalan/dashboard?poli=INT&poli=ANA,OBG"
				)
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, ralanData);
			assert.deepEqual(calls[0].body.variables, {
				input: { poli: ["INT", "ANA", "OBG"] },
			});
		}
	);
});
