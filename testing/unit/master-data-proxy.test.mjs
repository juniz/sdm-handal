import test from "node:test";
import assert from "node:assert/strict";
import module from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");

let mockToken = "test-jwt-token";

// Mock next/server, next/headers, and @/ alias before importing Next.js route modules.
const mockUrls = {
	"next/server": "data:text/javascript," + encodeURIComponent(`
		export class NextResponse {
			static json(body, init = {}) {
				return { status: init.status ?? 200, body, async json() { return body; } };
			}
		}
	`),
	"next/headers": "data:text/javascript," + encodeURIComponent(`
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

const { gqlServer, GqlServerError } = await import("../../src/lib/gql-server.js");
const bankRoute = await import("../../src/app/api/bank/route.js");
const bidangRoute = await import("../../src/app/api/bidang/route.js");
const departemenRoute = await import("../../src/app/api/departemen/route.js");
const sttsKerjaRoute = await import("../../src/app/api/stts-kerja/route.js");
const sttsWpRoute = await import("../../src/app/api/stts-wp/route.js");
const shiftsRoute = await import("../../src/app/api/shifts/route.js");
const jamJagaRoute = await import("../../src/app/api/jam-jaga/route.js");
const additionalShiftsRoute = await import("../../src/app/api/additional-shifts/route.js");
const scheduleRoute = await import("../../src/app/api/schedule/route.js");
const pegawaiOrganikRoute = await import("../../src/app/api/pegawai-organik/route.js");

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

test("gqlServer rejects missing auth_token without calling fetch", async () => {
	await withMockedEnv(null, async () => jsonFetchResponse({}), async (calls) => {
		await assert.rejects(
			() => gqlServer("query { bankList { namabank } }"),
			(err) => err instanceof GqlServerError && err.status === 401
		);
		assert.equal(calls.length, 0);
	});
});

test("gqlServer sends Bearer token and classifies UNAUTHENTICATED, BAD_USER_INPUT, and 500 errors", async () => {
	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				errors: [{ message: "Unauthorized", extensions: { code: "UNAUTHENTICATED" } }],
			}),
		async (calls) => {
			await assert.rejects(
				() => gqlServer("query { bankList { namabank } }"),
				(err) => err.status === 401
			);
			assert.equal(calls[0].headers.Authorization, `Bearer ${mockToken}`);
			assert.equal(calls[0].method, "POST");
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				errors: [
					{
						message: "Parameter departemen diperlukan",
						extensions: {
							code: "BAD_USER_INPUT",
							originalError: { statusCode: 400, message: "Parameter departemen diperlukan" },
						},
					},
				],
			}),
		async () => {
			await assert.rejects(
				() => gqlServer("query { jamJagaShifts(departemen: \"\") { shift } }"),
				(err) => err.status === 400 && err.message === "Parameter departemen diperlukan"
			);
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse(
				{
					errors: [{ message: "ER_BAD_FIELD_ERROR: Unknown column 'secret' in table" }],
				},
				500
			),
		async () => {
			await assert.rejects(
				() => gqlServer("query { bankList { namabank } }"),
				(err) => err.status === 500 && !err.message.includes("ER_BAD_FIELD_ERROR")
			);
		}
	);
});

test("bank, bidang, departemen, stts-kerja, stts-wp preserve response shapes and snake_case mapping", async () => {
	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { bankList: [{ namabank: "BRI" }] } }),
		async () => {
			const res = await bankRoute.GET();
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, { status: "success", data: [{ namabank: "BRI" }] });
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { bidangList: [{ nama: "Keperawatan" }] } }),
		async () => {
			const res = await bidangRoute.GET();
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, { status: "success", data: [{ nama: "Keperawatan" }] });
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: { departemenList: [{ depId: "IGD", nama: "Instalasi Gawat Darurat" }] },
			}),
		async () => {
			const res = await departemenRoute.GET();
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				data: [{ dep_id: "IGD", nama: "Instalasi Gawat Darurat" }],
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: { sttsKerjaList: [{ stts: "PNS", ktg: "Pegawai Negeri", indek: 1, hakcuti: 12 }] },
			}),
		async () => {
			const res = await sttsKerjaRoute.GET();
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				data: [{ stts: "PNS", ktg: "Pegawai Negeri", indek: 1, hakcuti: 12 }],
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { sttsWpList: [{ stts: "K/1", ktg: "Kawin 1" }] } }),
		async () => {
			const res = await sttsWpRoute.GET();
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, { status: "success", data: [{ stts: "K/1", ktg: "Kawin 1" }] });
		}
	);
});

test("shifts and additional-shifts preserve response shapes and snake_case jam_jaga keys", async () => {
	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					myShifts: [
						{ noId: 1, depId: "IGD", shift: "Pagi", jamMasuk: "07:00:00", jamPulang: "14:00:00" },
					],
				},
			}),
		async () => {
			const res = await shiftsRoute.GET();
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				message: "Data shift berhasil diambil",
				data: [
					{
						no_id: 1,
						dep_id: "IGD",
						shift: "Pagi",
						jam_masuk: "07:00:00",
						jam_pulang: "14:00:00",
					},
				],
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					myAdditionalShifts: [{ id: 10, tahun: 2026, bulan: "12", h1: "Pagi", h2: "" }],
				},
			}),
		async () => {
			const res = await additionalShiftsRoute.GET();
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				message: "Data shift tambahan berhasil diambil",
				data: [{ id: 10, tahun: 2026, bulan: "12", h1: "Pagi", h2: "" }],
			});
		}
	);
});

test("jam-jaga validates departemen and returns { status: 200, message, data }", async () => {
	await withMockedEnv(mockToken, async () => jsonFetchResponse({}), async (calls) => {
		const res = await jamJagaRoute.GET(new Request("http://localhost/api/jam-jaga"));
		assert.equal(res.status, 400);
		assert.deepEqual(res.body, { message: "Parameter departemen diperlukan" });
		assert.equal(calls.length, 0);
	});

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { jamJagaShifts: [{ shift: "Pagi" }] } }),
		async (calls) => {
			const res = await jamJagaRoute.GET(new Request("http://localhost/api/jam-jaga?departemen=IGD"));
			assert.equal(res.status, 200);
			assert.equal(calls[0].body.variables.departemen, "IGD");
			assert.deepEqual(res.body, {
				status: 200,
				message: "Data shift berhasil diambil",
				data: [{ shift: "Pagi" }],
			});
		}
	);
});

test("schedule GET and POST validate table enum, preserve null-to-empty-object, and proxy saveMySchedule", async () => {
	await withMockedEnv(mockToken, async () => jsonFetchResponse({}), async () => {
		const res = await scheduleRoute.GET(
			new Request("http://localhost/api/schedule?tahun=2026&bulan=12&table=users")
		);
		assert.equal(res.status, 400);
		assert.deepEqual(res.body, { message: "Tabel jadwal tidak valid" });
	});

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { mySchedule: null } }),
		async (calls) => {
			const res = await scheduleRoute.GET(
				new Request("http://localhost/api/schedule?tahun=2026&bulan=12")
			);
			assert.equal(res.status, 200);
			assert.deepEqual(calls[0].body.variables, {
				tahun: "2026",
				bulan: "12",
				table: "JADWAL_PEGAWAI",
			});
			assert.deepEqual(res.body, { message: "Data jadwal berhasil diambil", data: {} });
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { saveMySchedule: true } }),
		async (calls) => {
			const res = await scheduleRoute.POST(
				new Request("http://localhost/api/schedule", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						date: "2026-12-15",
						shift: "Pagi",
						table: "jadwal_tambahan",
					}),
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(calls[0].body.variables, {
				input: {
					date: "2026-12-15",
					shift: "Pagi",
					table: "JADWAL_TAMBAHAN",
				},
			});
			assert.deepEqual(res.body, { message: "Jadwal berhasil disimpan", data: true });
		}
	);
});

test("pegawai-organik preserves success and error shapes without leaking DB details", async () => {
	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					pegawaiOrganik: {
						pns: [{ nik: "1", nama: "A", jbtn: "Dokter", departemen: "IGD" }],
						polri: [],
						kontrak: [],
					},
				},
			}),
		async () => {
			const res = await pegawaiOrganikRoute.GET();
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				data: {
					pns: [{ nik: "1", nama: "A", jbtn: "Dokter", departemen: "IGD" }],
					polri: [],
					kontrak: [],
				},
			});
		}
	);

	await withMockedEnv(null, async () => jsonFetchResponse({}), async () => {
		const res = await pegawaiOrganikRoute.GET();
		assert.equal(res.status, 401);
		assert.deepEqual(res.body, {
			status: "error",
			error: "Unauthorized - Token tidak valid",
		});
	});

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ errors: [{ message: "SQL syntax error near SELECT" }] }, 500),
		async () => {
			const res = await pegawaiOrganikRoute.GET();
			assert.equal(res.status, 500);
			assert.deepEqual(res.body, {
				status: "error",
				error: "Gagal mengambil data pegawai organik",
			});
		}
	);
});

test("unauthenticated and backend-error responses match legacy shapes per route", async () => {
	await withMockedEnv(null, async () => jsonFetchResponse({}), async () => {
		assert.deepEqual((await bankRoute.GET()).body, { message: "Unauthorized" });
		assert.deepEqual((await bidangRoute.GET()).body, { message: "Unauthorized" });
		assert.deepEqual((await departemenRoute.GET()).body, { message: "Unauthorized" });
		assert.deepEqual((await sttsKerjaRoute.GET()).body, { message: "Unauthorized" });
		assert.deepEqual((await sttsWpRoute.GET()).body, { message: "Unauthorized" });
		assert.deepEqual((await shiftsRoute.GET()).body, { error: "Unauthorized" });
		assert.deepEqual((await additionalShiftsRoute.GET()).body, { error: "Unauthorized" });
		assert.deepEqual(
			(await jamJagaRoute.GET(new Request("http://localhost/api/jam-jaga"))).body,
			{ error: "Unauthorized" }
		);
		assert.deepEqual(
			(await scheduleRoute.GET(new Request("http://localhost/api/schedule"))).body,
			{ error: "Unauthorized" }
		);
		assert.deepEqual(
			(await scheduleRoute.POST(new Request("http://localhost/api/schedule", { method: "POST" }))).body,
			{ error: "Unauthorized" }
		);
	});

	await withMockedEnv(
		mockToken,
		async () => {
			throw new Error("ECONNREFUSED 127.0.0.1:3001");
		},
		async () => {
			const resBank = await bankRoute.GET();
			assert.equal(resBank.status, 500);
			assert.deepEqual(resBank.body, { message: "Terjadi kesalahan saat mengambil data bank" });

			const resSchedule = await scheduleRoute.GET(
				new Request("http://localhost/api/schedule?tahun=2026&bulan=12")
			);
			assert.equal(resSchedule.status, 500);
			assert.deepEqual(resSchedule.body, { message: "Terjadi kesalahan saat mengambil jadwal" });
		}
	);
});
