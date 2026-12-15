import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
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
	jose:
		"data:text/javascript," +
		encodeURIComponent(`
		export async function jwtVerify(token) {
			if (token === "test-jwt-token") {
				return { payload: { username: "9999" } };
			}
			throw new Error("Invalid token");
		}
		export class SignJWT {
			setProtectedHeader() { return this; }
			setIssuedAt() { return this; }
			setExpirationTime() { return this; }
			async sign() { return "test-jwt-token"; }
		}
	`),
	xlsx:
		"data:text/javascript," +
		encodeURIComponent(`
		export function read(buffer, opts) {
			return globalThis.__TEST_XLSX__.read(buffer, opts);
		}
		export const utils = {
			sheet_to_json(sheet, opts) {
				return globalThis.__TEST_XLSX__.utils.sheet_to_json(sheet, opts);
			},
		};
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

const {
	MAX_UPLOAD_MULTIPART_OVERHEAD_BYTES,
	MAX_UPLOAD_ROWS,
	MAX_UPLOAD_SIZE_BYTES,
	isContentLengthTooLarge,
	parseGajiAmount,
	parseUploadGajiRows,
} = await import("../../src/lib/gaji-proxy.js");
const gajiRoute = await import("../../src/app/api/gaji/route.js");
const gajiValidasiRoute = await import("../../src/app/api/gaji/validasi/route.js");
const gajiUploadRoute = await import("../../src/app/api/gaji/upload/route.js");
const gajiPegawaiRoute = await import("../../src/app/api/gaji-pegawai/route.js");
const mappingRoute = await import("../../src/app/api/gaji-pegawai/mapping/route.js");
const printRoute = await import("../../src/app/api/gaji-pegawai/print/route.js");
const radiologiRoute = await import("../../src/app/api/gaji-pegawai/tunjangan-radiologi/route.js");
const settingsRoute = await import("../../src/app/api/penggajian-settings/route.js");

function withMockedEnv(token, fetchImpl, fn, xlsxImpl = null) {
	const originalFetch = globalThis.fetch;
	const calls = [];
	globalThis.__TEST_AUTH_TOKEN__ = token;
	if (xlsxImpl) {
		globalThis.__TEST_XLSX__ = xlsxImpl;
	}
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
			delete globalThis.__TEST_XLSX__;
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

function gqlErrorPayload(statusCode, errorName, message, code = "INTERNAL_SERVER_ERROR") {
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

function makeUploadReq(fields, { headers = {}, onFormData } = {}) {
	const normalizedHeaders = new Map(
		Object.entries(headers).map(([k, v]) => [k.toLowerCase(), String(v)])
	);
	return {
		headers: {
			get(name) {
				return normalizedHeaders.get(name.toLowerCase()) ?? null;
			},
		},
		async formData() {
			if (onFormData) onFormData();
			return {
				get(key) {
					return key in fields ? fields[key] : null;
				},
			};
		},
	};
}

test("gaji GET maps myGajiList to snake_case and preserves 401/400/403/500 shapes", async () => {
	await withMockedEnv(null, async () => jsonFetchResponse({}), async (calls) => {
		const res = await gajiRoute.GET(new Request("http://localhost/api/gaji"));
		assert.equal(res.status, 401);
		assert.deepEqual(res.body, { error: "Unauthorized" });
		assert.equal(calls.length, 0);
	});

	await withMockedEnv(mockToken, async () => jsonFetchResponse({}), async (calls) => {
		const res = await gajiRoute.GET(
			new Request("http://localhost/api/gaji?periode_tahun=abc")
		);
		assert.equal(res.status, 400);
		assert.deepEqual(res.body, { message: "Parameter periode tidak valid" });
		assert.equal(calls.length, 0);
	});

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					myGajiList: [
						{
							id: 11,
							nik: "1001",
							nama: "Siti",
							jbtn: "Perawat",
							departemen: "IGD",
							departemenName: "Instalasi Gawat Darurat",
							periodeTahun: 2026,
							periodeBulan: 11,
							jenis: "GAJI",
							gaji: 4500000,
							gajiOriginal: 4700000,
							bpjsKesehatan: 100000,
							bpjsKetenagakerjaan: 100000,
							bpjsKesehatanNominal: 100000,
							bpjsKetenagakerjaanNominal: 100000,
							tandaTangan: "data:image/png;base64,sig",
							uploadedBy: "9999",
							uploadedAt: "2026-11-01T00:00:00.000Z",
							createdAt: "2026-11-01T00:00:00.000Z",
							updatedAt: "2026-11-01T00:00:00.000Z",
						},
					],
				},
			}),
		async (calls) => {
			const res = await gajiRoute.GET(
				new Request("http://localhost/api/gaji?periode_tahun=2026&periode_bulan=11&search=Siti")
			);
			assert.equal(res.status, 200);
			assert.equal(res.body.status, 200);
			assert.equal(res.body.message, "Data gaji berhasil diambil");
			assert.deepEqual(res.body.data, [
				{
					id: 11,
					nik: "1001",
					nama: "Siti",
					jbtn: "Perawat",
					departemen: "IGD",
					departemen_name: "Instalasi Gawat Darurat",
					periode_tahun: 2026,
					periode_bulan: 11,
					jenis: "GAJI",
					gaji: 4500000,
					gaji_original: 4700000,
					bpjs_kesehatan: 100000,
					bpjs_ketenagakerjaan: 100000,
					bpjs_kesehatan_nominal: 100000,
					bpjs_ketenagakerjaan_nominal: 100000,
					tanda_tangan: "data:image/png;base64,sig",
					uploaded_by: "9999",
					uploaded_at: "2026-11-01T00:00:00.000Z",
					created_at: "2026-11-01T00:00:00.000Z",
					updated_at: "2026-11-01T00:00:00.000Z",
				},
			]);
			assert.deepEqual(calls[0].body.variables, {
				filter: { periodeTahun: 2026, periodeBulan: 11, search: "Siti" },
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorPayload(403, "Forbidden", "Akses ditolak", "FORBIDDEN"),
		async () => {
			const res = await gajiRoute.GET(new Request("http://localhost/api/gaji"));
			assert.equal(res.status, 403);
			assert.deepEqual(res.body, { message: "Akses ditolak" });
		}
	);
});

test("gaji/validasi GET filters validated rows and POST signs gaji with 401/400/403/404", async () => {
	await withMockedEnv(null, async () => jsonFetchResponse({}), async () => {
		const res = await gajiValidasiRoute.GET(new Request("http://localhost/api/gaji/validasi"));
		assert.equal(res.status, 401);
		assert.deepEqual(res.body, { error: "Unauthorized" });
	});

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					myGajiValidasiList: [
						{
							id: 10,
							nik: "1001",
							namaPegawai: "Siti",
							periodeTahun: 2026,
							periodeBulan: 10,
							jenis: "GAJI",
							nominal: 4000000,
							gajiOriginal: 4200000,
							isValidated: false,
							validasiId: null,
						},
						{
							id: 11,
							nik: "1001",
							namaPegawai: "Siti",
							periodeTahun: 2026,
							periodeBulan: 11,
							jenis: "GAJI",
							nominal: 4500000,
							gajiOriginal: 4700000,
							isValidated: true,
							validasiId: 91,
							tandaTangan: "sig-1",
							catatan: "OK",
							signedAt: "2026-11-05T10:00:00.000Z",
							jbtn: "Perawat",
							departemen: "IGD",
							departemenName: "IGD",
							status: "validated",
							validatedBy: "1001",
							validatedAt: "2026-11-05T10:00:00.000Z",
						},
					],
				},
			}),
		async (calls) => {
			const res = await gajiValidasiRoute.GET(
				new Request("http://localhost/api/gaji/validasi?periode_tahun=2026&periode_bulan=11")
			);
			assert.equal(res.status, 200);
			assert.equal(res.body.success, true);
			assert.equal(res.body.data.length, 1);
			assert.equal(res.body.data[0].id, 91);
			assert.equal(res.body.data[0].gaji_id, 11);
			assert.equal(res.body.data[0].gaji, 4700000);
			assert.equal(res.body.data[0].nama, "Siti");
			assert.deepEqual(calls[0].body.variables, { periodeTahun: 2026, periodeBulan: 11 });
		}
	);

	await withMockedEnv(mockToken, async () => jsonFetchResponse({}), async () => {
		const res = await gajiValidasiRoute.POST(
			makeJsonReq("http://localhost/api/gaji/validasi", "POST", { gaji_id: 11 })
		);
		assert.equal(res.status, 400);
		assert.deepEqual(res.body, { message: "Gaji ID dan tanda tangan wajib diisi" });
	});

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { signGaji: true } }),
		async (calls) => {
			const res = await gajiValidasiRoute.POST(
				makeJsonReq("http://localhost/api/gaji/validasi", "POST", {
					gaji_id: 11,
					tanda_tangan: "data:image/png;base64,abc",
					catatan: "Sudah diterima",
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				success: true,
				message: "Tanda tangan berhasil disimpan",
				data: null,
			});
			assert.deepEqual(calls[0].body.variables, {
				input: {
					gajiId: 11,
					tandaTangan: "data:image/png;base64,abc",
					catatan: "Sudah diterima",
				},
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorPayload(404, "Not Found", "Data gaji tidak ditemukan"),
		async () => {
			const res = await gajiValidasiRoute.POST(
				makeJsonReq("http://localhost/api/gaji/validasi", "POST", {
					gaji_id: 999,
					tanda_tangan: "sig",
				})
			);
			assert.equal(res.status, 404);
			assert.deepEqual(res.body, { message: "Data gaji tidak ditemukan" });
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			gqlErrorPayload(403, "Forbidden", "Anda hanya dapat menandatangani gaji sendiri", "FORBIDDEN"),
		async () => {
			const res = await gajiValidasiRoute.POST(
				makeJsonReq("http://localhost/api/gaji/validasi", "POST", {
					gaji_id: 12,
					tanda_tangan: "sig",
				})
			);
			assert.equal(res.status, 403);
			assert.deepEqual(res.body, { message: "Anda hanya dapat menandatangani gaji sendiri" });
		}
	);
});

test("gaji/upload validates extension, 5MB limit, parses rows in memory without fs, and forwards 403 KEU", async () => {
	const uploadSource = fs.readFileSync(
		path.join(rootDir, "src/app/api/gaji/upload/route.js"),
		"utf8"
	);
	assert.equal(/\bfs\b/.test(uploadSource), false);

	await withMockedEnv(null, async () => jsonFetchResponse({}), async () => {
		let formDataCalled = false;
		const res = await gajiUploadRoute.POST(
			makeUploadReq({}, { onFormData: () => { formDataCalled = true; } })
		);
		assert.equal(res.status, 401);
		assert.deepEqual(res.body, { message: "Unauthorized" });
		assert.equal(formDataCalled, false);
	});

	await withMockedEnv("invalid-jwt-token", async () => jsonFetchResponse({}), async () => {
		let formDataCalled = false;
		const res = await gajiUploadRoute.POST(
			makeUploadReq({}, { onFormData: () => { formDataCalled = true; } })
		);
		assert.equal(res.status, 401);
		assert.deepEqual(res.body, { message: "Unauthorized" });
		assert.equal(formDataCalled, false);
	});

	await withMockedEnv(mockToken, async () => jsonFetchResponse({}), async (calls) => {
		let formDataCalled = false;
		const res = await gajiUploadRoute.POST(
			makeUploadReq(
				{},
				{
					headers: {
						"content-length": MAX_UPLOAD_SIZE_BYTES + MAX_UPLOAD_MULTIPART_OVERHEAD_BYTES + 1,
					},
					onFormData: () => {
						formDataCalled = true;
					},
				}
			)
		);
		assert.equal(res.status, 413);
		assert.deepEqual(res.body, { message: "Ukuran file maksimal 5 MB" });
		assert.equal(formDataCalled, false);
		assert.equal(calls.length, 0);
	});

	await withMockedEnv(mockToken, async () => jsonFetchResponse({}), async (calls) => {
		const badFile = new File(["hello"], "gaji.csv", { type: "text/csv" });
		const res = await gajiUploadRoute.POST(
			makeUploadReq({ file: badFile, periode_tahun: "2026", periode_bulan: "11" })
		);
		assert.equal(res.status, 400);
		assert.deepEqual(res.body, { message: "File harus berformat Excel (.xlsx atau .xls)" });
		assert.equal(calls.length, 0);
	});

	await withMockedEnv(mockToken, async () => jsonFetchResponse({}), async (calls) => {
		const bigBuffer = new Uint8Array(5 * 1024 * 1024 + 1);
		const bigFile = new File([bigBuffer], "gaji.xlsx", {
			type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
		});
		const res = await gajiUploadRoute.POST(
			makeUploadReq({ file: bigFile, periode_tahun: "2026", periode_bulan: "11" })
		);
		assert.equal(res.status, 400);
		assert.deepEqual(res.body, { message: "Ukuran file maksimal 5 MB" });
		assert.equal(calls.length, 0);
	});

	await withMockedEnv(mockToken, async () => jsonFetchResponse({}), async () => {
		const file = new File(["dummy"], "gaji.xlsx");
		const res = await gajiUploadRoute.POST(
			makeUploadReq({ file, periode_tahun: "2026", periode_bulan: "13" })
		);
		assert.equal(res.status, 400);
		assert.deepEqual(res.body, { message: "Bulan harus antara 1-12" });
	});

	const origWriteFile = fs.promises.writeFile;
	const origMkdir = fs.promises.mkdir;
	let fsCalled = false;
	fs.promises.writeFile = async () => {
		fsCalled = true;
		throw new Error("fs.promises.writeFile must not be called");
	};
	fs.promises.mkdir = async () => {
		fsCalled = true;
		throw new Error("fs.promises.mkdir must not be called");
	};

	try {
		const mockXlsx = {
			read(buffer, opts) {
				assert.equal(Buffer.isBuffer(buffer), true);
				assert.deepEqual(opts, { type: "buffer", sheetRows: MAX_UPLOAD_ROWS + 2 });
				return { SheetNames: ["Sheet1"], Sheets: { Sheet1: {} } };
			},
			utils: {
				sheet_to_json() {
					return [
						["NIK", "Nama", "Jenis", "Total Gaji"],
						["1001", "Siti", "Gaji", 5000000],
						["1002", "Budi", "Jasa", "2500000"],
					];
				},
			},
		};

		await withMockedEnv(
			mockToken,
			async () =>
				jsonFetchResponse({
					data: {
						uploadGajiExcel: {
							totalRecords: 2,
							successCount: 2,
							errorCount: 0,
							errors: [],
							successRecords: [
								{ nik: "1001", nama: "Siti", jenis: "GAJI", gaji: 5000000 },
							],
						},
					},
				}),
			async (calls) => {
				const okFile = new File(["excel-bytes"], "gaji-nov.xlsx");
				const res = await gajiUploadRoute.POST(
					makeUploadReq({ file: okFile, periode_tahun: "2026", periode_bulan: "11" })
				);
				assert.equal(fsCalled, false);
				assert.equal(res.status, 200);
				assert.deepEqual(res.body, {
					status: 200,
					message: "Upload selesai",
					data: {
						total_records: 2,
						success_count: 2,
						error_count: 0,
						errors: [],
						success_records: [
							{ nik: "1001", nama: "Siti", jenis: "GAJI", gaji: 5000000 },
						],
					},
				});
				assert.deepEqual(calls[0].body.variables, {
					input: {
						periodeTahun: 2026,
						periodeBulan: 11,
						fileName: "gaji-nov.xlsx",
						rows: [
							{ rowNumber: 2, nik: "1001", nama: "Siti", jenis: "Gaji", totalGaji: 5000000 },
							{ rowNumber: 3, nik: "1002", nama: "Budi", jenis: "Jasa", totalGaji: 2500000 },
						],
					},
				});
			},
			mockXlsx
		);

		await withMockedEnv(
			mockToken,
			async () =>
				gqlErrorPayload(
					403,
					"Forbidden",
					"Hanya user departemen KEU yang dapat mengupload gaji",
					"FORBIDDEN"
				),
			async () => {
				const okFile = new File(["excel-bytes"], "gaji-nov.xls");
				const res = await gajiUploadRoute.POST(
					makeUploadReq({ file: okFile, periode_tahun: "2026", periode_bulan: "11" })
				);
				assert.equal(res.status, 403);
				assert.deepEqual(res.body, {
					message: "Hanya user departemen KEU yang dapat mengupload gaji",
				});
			},
			mockXlsx
		);

		const invalidAmountXlsx = {
			read(buffer, opts) {
				assert.deepEqual(opts, { type: "buffer", sheetRows: MAX_UPLOAD_ROWS + 2 });
				return { SheetNames: ["Sheet1"], Sheets: { Sheet1: {} } };
			},
			utils: {
				sheet_to_json() {
					return [
						["NIK", "Nama", "Jenis", "Total Gaji"],
						["1001", "Siti", "Gaji", "Rp 5.000.000"],
						["1002", "Budi", "Jasa"],
						["1003", "Andi", "Gaji", -500],
					];
				},
			},
		};

		await withMockedEnv(
			mockToken,
			async () => jsonFetchResponse({}),
			async (calls) => {
				const okFile = new File(["excel-bytes"], "gaji-invalid.xlsx");
				const res = await gajiUploadRoute.POST(
					makeUploadReq({ file: okFile, periode_tahun: "2026", periode_bulan: "11" })
				);
				assert.equal(res.status, 400);
				assert.deepEqual(res.body, {
					message: "Format gaji tidak valid pada baris: 2, 4",
				});
				assert.equal(calls.length, 0);
			},
			invalidAmountXlsx
		);

		const tooManyRowsXlsx = {
			read() {
				return { SheetNames: ["Sheet1"], Sheets: { Sheet1: {} } };
			},
			utils: {
				sheet_to_json() {
					return Array.from({ length: MAX_UPLOAD_ROWS + 2 }, (_, idx) =>
						idx === 0 ? ["NIK", "Nama", "Jenis", "Total Gaji"] : ["1001", "Siti", "Gaji", 1000]
					);
				},
			},
		};

		await withMockedEnv(
			mockToken,
			async () => jsonFetchResponse({}),
			async (calls) => {
				const okFile = new File(["excel-bytes"], "gaji-huge.xlsx");
				const res = await gajiUploadRoute.POST(
					makeUploadReq({ file: okFile, periode_tahun: "2026", periode_bulan: "11" })
				);
				assert.equal(res.status, 400);
				assert.deepEqual(res.body, { message: "Maksimal 5000 baris" });
				assert.equal(calls.length, 0);
			},
			tooManyRowsXlsx
		);
	} finally {
		fs.promises.writeFile = origWriteFile;
		fs.promises.mkdir = origMkdir;
	}
});

test("gaji-pegawai GET forwards filters, omits 'all', and maps snake_case + pagination", async () => {
	await withMockedEnv(null, async () => jsonFetchResponse({}), async () => {
		const res = await gajiPegawaiRoute.GET(new Request("http://localhost/api/gaji-pegawai"));
		assert.equal(res.status, 401);
		assert.deepEqual(res.body, { message: "Unauthorized" });
	});

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					gajiPegawaiList: {
						data: [
							{
								id: 1,
								nik: "1001",
								nama: "Siti",
								periodeBulan: 11,
								periodeTahun: 2026,
								jenis: "Gaji",
								gaji: 4500000,
								gajiOriginal: 4700000,
								bpjsKesehatanNominal: 100000,
								bpjsKetenagakerjaanNominal: 100000,
								uploadedBy: "9999",
								uploadedAt: "2026-11-01T00:00:00.000Z",
							},
						],
						pagination: { page: 2, limit: 25, total: 30, totalPages: 2 },
					},
				},
			}),
		async (calls) => {
			const res = await gajiPegawaiRoute.GET(
				new Request(
					"http://localhost/api/gaji-pegawai?page=2&limit=25&bulan=all&tahun=2026&jenis=all&departemen=IGD&search=Siti"
				)
			);
			assert.equal(res.status, 200);
			assert.equal(res.body.status, "success");
			assert.deepEqual(res.body.pagination, { page: 2, limit: 25, total: 30, totalPages: 2 });
			assert.deepEqual(res.body.data[0], {
				id: 1,
				nik: "1001",
				nama: "Siti",
				periode_bulan: 11,
				periode_tahun: 2026,
				jenis: "Gaji",
				gaji: 4500000,
				gaji_original: 4700000,
				bpjs_kesehatan_nominal: 100000,
				bpjs_ketenagakerjaan_nominal: 100000,
				uploaded_by: "9999",
				uploaded_at: "2026-11-01T00:00:00.000Z",
			});
			assert.deepEqual(calls[0].body.variables, {
				filter: { page: 2, limit: 25, search: "Siti", tahun: 2026, departemen: "IGD" },
			});
		}
	);
});

test("gaji-pegawai/mapping GET & POST handle kategori CRUD, mapping, BPJS, and 403/404/409/400", async () => {
	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					gajiPegawaiMapping: {
						kategori: [{ id: 1, nama: "Nakes", urutan: 1, createdAt: "2026-01-01T00:00:00.000Z" }],
						pegawai: [
							{
								nik: "1001",
								nama: "Siti",
								jabatan: "Perawat",
								departemen: "IGD",
								namaDepartemen: "IGD",
								mulaiKontrak: "2020-01-01T00:00:00.000Z",
								kategoriId: 1,
								namaKategori: "Nakes",
								kategoriUrutan: 1,
								bpjsKesehatan: 100000,
								bpjsKetenagakerjaan: 50000,
							},
						],
					},
				},
			}),
		async (calls) => {
			const res = await mappingRoute.GET(
				new Request("http://localhost/api/gaji-pegawai/mapping?hanya_2018=false&kategori_id=unmapped")
			);
			assert.equal(res.status, 200);
			assert.equal(res.body.status, "success");
			assert.equal(res.body.kategori[0].created_at, "2026-01-01T00:00:00.000Z");
			assert.equal(res.body.pegawai[0].bpjs_kesehatan, 100000);
			assert.deepEqual(calls[0].body.variables, {
				filter: { kategoriId: "unmapped", filterKontrak: "all" },
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: { createGajiKategori: { success: true, message: "Kategori berhasil ditambahkan" } },
			}),
		async (calls) => {
			const res = await mappingRoute.POST(
				makeJsonReq("http://localhost/api/gaji-pegawai/mapping", "POST", {
					action: "add_kategori",
					nama: "Farmasi",
					urutan: "3",
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, { status: "success", message: "Kategori berhasil ditambahkan" });
			assert.deepEqual(calls[0].body.variables, { input: { nama: "Farmasi", urutan: 3 } });
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: { updateGajiKategori: { success: true, message: "Kategori berhasil diperbarui" } },
			}),
		async (calls) => {
			const res = await mappingRoute.POST(
				makeJsonReq("http://localhost/api/gaji-pegawai/mapping", "POST", {
					action: "update_kategori",
					id: 2,
					nama: "Apoteker",
					urutan: 2,
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(calls[0].body.variables, {
				input: { id: 2, nama: "Apoteker", urutan: 2 },
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: { deleteGajiKategori: { success: true, message: "Kategori berhasil dihapus" } },
			}),
		async (calls) => {
			const res = await mappingRoute.POST(
				makeJsonReq("http://localhost/api/gaji-pegawai/mapping", "POST", {
					action: "delete_kategori",
					id: "2",
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(calls[0].body.variables, { id: 2 });
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: { setGajiPegawaiMapping: { success: true, message: "Mapping 2 pegawai berhasil disimpan" } },
			}),
		async (calls) => {
			const res = await mappingRoute.POST(
				makeJsonReq("http://localhost/api/gaji-pegawai/mapping", "POST", {
					action: "set_mapping",
					nik_list: ["1001", "1002"],
					kategori_id: null,
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(calls[0].body.variables, {
				input: { nikList: ["1001", "1002"], kategoriId: null },
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: { setGajiPegawaiBpjs: { success: true, message: "Nominal BPJS berhasil disimpan" } },
			}),
		async (calls) => {
			const res = await mappingRoute.POST(
				makeJsonReq("http://localhost/api/gaji-pegawai/mapping", "POST", {
					action: "set_bpjs",
					nik: "1001",
					bpjs_kesehatan: "120000",
					bpjs_ketenagakerjaan: 80000,
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(calls[0].body.variables, {
				input: { nik: "1001", bpjsKesehatan: 120000, bpjsKetenagakerjaan: 80000 },
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					setGajiPegawaiBpjsBulk: {
						success: true,
						message: "Nominal BPJS massal berhasil disimpan",
					},
				},
			}),
		async (calls) => {
			const res = await mappingRoute.POST(
				makeJsonReq("http://localhost/api/gaji-pegawai/mapping", "POST", {
					action: "set_bpjs_bulk",
					nik_list: ["1001", "1002"],
					bpjs_kesehatan: 100000,
					bpjs_ketenagakerjaan: 50000,
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(calls[0].body.variables, {
				input: { nikList: ["1001", "1002"], bpjsKesehatan: 100000, bpjsKetenagakerjaan: 50000 },
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorPayload(409, "Conflict", "Kategori sudah ada"),
		async () => {
			const res = await mappingRoute.POST(
				makeJsonReq("http://localhost/api/gaji-pegawai/mapping", "POST", {
					action: "add_kategori",
					nama: "Nakes",
				})
			);
			assert.equal(res.status, 409);
			assert.deepEqual(res.body, { status: "error", message: "Kategori sudah ada" });
		}
	);

	await withMockedEnv(mockToken, async () => jsonFetchResponse({}), async () => {
		const res = await mappingRoute.POST(
			makeJsonReq("http://localhost/api/gaji-pegawai/mapping", "POST", { action: "unknown" })
		);
		assert.equal(res.status, 400);
		assert.deepEqual(res.body, { status: "error", message: "Action tidak dikenal" });
	});
});

test("gaji-pegawai/print, tunjangan-radiologi, and penggajian-settings preserve contracts and errors", async () => {
	await withMockedEnv(mockToken, async () => jsonFetchResponse({}), async () => {
		const res = await printRoute.GET(
			new Request("http://localhost/api/gaji-pegawai/print?tahun=2026")
		);
		assert.equal(res.status, 400);
		assert.deepEqual(res.body, {
			status: "error",
			message: "Parameter bulan dan tahun wajib diisi",
		});
	});

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					gajiPegawaiPrint: {
						data: [
							{
								id: 1,
								nik: "1001",
								nama: "Siti",
								jabatan: "Perawat",
								mulaiKontrak: "2020-01-01T00:00:00.000Z",
								gaji: 4500000,
								periodeBulan: 11,
								periodeTahun: 2026,
								jenis: "Gaji",
								tandaTangan: null,
								signedAt: null,
								kategoriId: 1,
								kategoriJenis: "Nakes",
								kategoriUrutan: 1,
								bpjsKesehatan: 100000,
								bpjsKetenagakerjaan: 50000,
							},
						],
						settings: {
							id: 1,
							karumkitNama: "drg. Wahyu",
							karumkitPangkat: "AKBP",
							karumkitNip: "76030927",
							bendaharaNama: "Sunarti",
							bendaharaPangkat: "PENDA",
							bendaharaNip: "19780120",
							bpjsKesehatanNominal: 100000,
							bpjsKetenagakerjaanNominal: 50000,
							createdAt: null,
							updatedAt: null,
						},
						summary: {
							totalRecords: 1,
							totalGaji: 4500000,
							periode: { bulan: 11, tahun: 2026 },
							jenis: "Gaji",
						},
					},
				},
			}),
		async (calls) => {
			const res = await printRoute.GET(
				new Request("http://localhost/api/gaji-pegawai/print?bulan=11&tahun=2026&jenis=Gaji&departemen=IGD")
			);
			assert.equal(res.status, 200);
			assert.equal(res.body.status, "success");
			assert.equal(res.body.data[0].kategori_jenis, "Nakes");
			assert.equal(res.body.settings.karumkit_nama, "drg. Wahyu");
			assert.equal(res.body.summary.totalGaji, 4500000);
			assert.deepEqual(calls[0].body.variables, {
				filter: { bulan: 11, tahun: 2026, jenis: "Gaji", departemen: "IGD" },
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					tunjanganRadiologiList: {
						data: [
							{
								id: 5,
								nik: "2001",
								nama: "Rina",
								jabatan: "Radiografer",
								bidang: "Penunjang",
								departemen: "RAD",
								namaDepartemen: "INST. RADIOLOGI",
								mulaiKontrak: "2021-03-01T00:00:00.000Z",
								tunjangan: 750000,
							},
						],
						settings: {
							karumkitNama: "drg. Wahyu",
							karumkitPangkat: "AKBP",
							karumkitNip: "NRP 76030927",
							bendaharaNama: "Sunarti",
							bendaharaPangkat: "PENDA",
							bendaharaNip: "NIP 1978",
						},
					},
				},
			}),
		async () => {
			const res = await radiologiRoute.GET();
			assert.equal(res.status, 200);
			assert.equal(res.body.status, "success");
			assert.equal(res.body.data[0].nama_departemen, "INST. RADIOLOGI");
			assert.equal(res.body.data[0].tunjangan, 750000);
			assert.equal(res.body.settings.bendahara_nama, "Sunarti");
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					saveTunjanganRadiologi: {
						success: true,
						message: "Tunjangan khusus radiologi berhasil disimpan",
					},
				},
			}),
		async (calls) => {
			const res = await radiologiRoute.POST(
				makeJsonReq("http://localhost/api/gaji-pegawai/tunjangan-radiologi", "POST", {
					nik: "2001",
					tunjangan: 800000,
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				message: "Tunjangan khusus radiologi berhasil disimpan",
			});
			assert.deepEqual(calls[0].body.variables, { input: { nik: "2001", tunjangan: 800000 } });
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { penggajianSettings: null } }),
		async () => {
			const res = await settingsRoute.GET();
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, { status: "success", data: null });
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { savePenggajianSettings: true } }),
		async (calls) => {
			const res = await settingsRoute.POST(
				makeJsonReq("http://localhost/api/penggajian-settings", "POST", {
					karumkit_nama: "drg. Wahyu",
					karumkit_pangkat: "AKBP",
					karumkit_nip: "76030927",
					bendahara_nama: "Sunarti",
					bendahara_pangkat: "PENDA",
					bendahara_nip: "1978",
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				message: "Pengaturan berhasil diperbarui",
			});
			assert.deepEqual(calls[0].body.variables, {
				input: {
					karumkitNama: "drg. Wahyu",
					karumkitPangkat: "AKBP",
					karumkitNip: "76030927",
					bendaharaNama: "Sunarti",
					bendaharaPangkat: "PENDA",
					bendaharaNip: "1978",
				},
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorPayload(403, "Forbidden", "Akses ditolak", "FORBIDDEN"),
		async () => {
			const res = await settingsRoute.GET();
			assert.equal(res.status, 403);
			assert.deepEqual(res.body, { status: "error", message: "Akses ditolak" });
		}
	);
});


test("gaji-proxy upload helpers validate Content-Length and reject invalid amounts with 10-row cap", () => {
	const maxAllowed = MAX_UPLOAD_SIZE_BYTES + MAX_UPLOAD_MULTIPART_OVERHEAD_BYTES;
	assert.equal(isContentLengthTooLarge(null), false);
	assert.equal(isContentLengthTooLarge(String(maxAllowed)), false);
	assert.equal(isContentLengthTooLarge(String(maxAllowed + 1)), true);

	assert.equal(parseGajiAmount(0), 0);
	assert.equal(parseGajiAmount(" 5000000 "), 5000000);
	assert.equal(parseGajiAmount("Rp 5.000.000"), null);
	assert.equal(parseGajiAmount("5000abc"), null);
	assert.equal(parseGajiAmount(""), null);
	assert.equal(parseGajiAmount(-1), null);

	const sheet = [
		["NIK", "Nama", "Jenis", "Total Gaji"],
		["1001", "A", "Gaji"], // length < 4 -> skipped
		...Array.from({ length: 12 }, (_, idx) => [`10${idx + 2}`, "X", "Gaji", "Rp 5.000.000"]),
	];
	const parsed = parseUploadGajiRows(sheet);
	assert.equal(parsed.rows.length, 0);
	assert.equal(parsed.invalidRows.length, 12);
	assert.equal(
		parsed.errorMessage,
		"Format gaji tidak valid pada baris: 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, dst."
	);
});
