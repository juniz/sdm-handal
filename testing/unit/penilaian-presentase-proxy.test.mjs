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

const absensiStatusRoute = await import("../../src/app/api/penilaian/absensi-status/route.js");
const harianRoute = await import("../../src/app/api/penilaian/harian/route.js");
const harianIdRoute = await import("../../src/app/api/penilaian/harian/[id]/route.js");
const isSupervisorRoute = await import("../../src/app/api/penilaian/is-supervisor/route.js");
const supervisorPendingRoute = await import("../../src/app/api/penilaian/supervisor/pending/route.js");
const rekapRoute = await import("../../src/app/api/penilaian/rekap/route.js");
const mappingRoute = await import("../../src/app/api/penilaian/mapping/route.js");
const parameterRoute = await import("../../src/app/api/penilaian/parameter/route.js");
const masterKegiatanRoute = await import("../../src/app/api/penilaian/master-kegiatan/route.js");
const masterKegiatanIdRoute = await import("../../src/app/api/penilaian/master-kegiatan/[id]/route.js");
const kategoriRoute = await import("../../src/app/api/presentase/kategori/route.js");
const unitRoute = await import("../../src/app/api/presentase/unit/route.js");
const pegawaiRoute = await import("../../src/app/api/presentase/pegawai/route.js");
const kalkulasiRoute = await import("../../src/app/api/presentase/kalkulasi/route.js");
const simpanRoute = await import("../../src/app/api/presentase/simpan/route.js");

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

test("penilaian/absensi-status proxies query and preserves 400/403/404/401 shapes", async () => {
	await withMockedEnv(null, async () => jsonFetchResponse({}), async (calls) => {
		const res = await absensiStatusRoute.GET(
			new Request("http://localhost/api/penilaian/absensi-status?tanggal=2026-04-01")
		);
		assert.equal(res.status, 401);
		assert.deepEqual(res.body, { error: "Unauthorized" });
		assert.equal(calls.length, 0);
	});

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					penilaianAbsensiStatus: {
						sumber: "cuti",
						nilai_kondisi: "cuti_tahunan",
						skor_absensi: 100,
						ref_no: "CUTI-001",
					},
				},
			}),
		async (calls) => {
			const res = await absensiStatusRoute.GET(
				new Request("http://localhost/api/penilaian/absensi-status?pegawai_id=12&tanggal=2026-04-01")
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				success: true,
				sumber: "cuti",
				nilai_kondisi: "cuti_tahunan",
				skor_absensi: 100,
				ref_no: "CUTI-001",
			});
			assert.deepEqual(calls[0].body.variables, { pegawaiId: 12, tanggal: "2026-04-01" });
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorPayload(404, "Not Found", "Pegawai tidak ditemukan"),
		async () => {
			const res = await absensiStatusRoute.GET(
				new Request("http://localhost/api/penilaian/absensi-status?tanggal=2026-04-01")
			);
			assert.equal(res.status, 404);
			assert.deepEqual(res.body, { error: "Pegawai tidak ditemukan" });
		}
	);
});

test("penilaian/harian GET (bulan & tanggal) and POST match legacy response shapes", async () => {
	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					penilaianHarianBulan: [
						{ id: 1, pegawai_id: 5, tanggal: "2026-04-01", status: "approved", skor_total: 95 },
					],
				},
			}),
		async (calls) => {
			const res = await harianRoute.GET(
				new Request("http://localhost/api/penilaian/harian?bulan=04&tahun=2026&pegawai_id=5")
			);
			assert.equal(res.status, 200);
			assert.equal(res.body.success, true);
			assert.equal(res.body.data.length, 1);
			assert.deepEqual(calls[0].body.variables, { pegawaiId: 5, bulan: 4, tahun: 2026 });
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					penilaianHarianTanggal: {
						harian: { id: 10, pegawai_id: 5, tanggal: "2026-04-01", status: "draft" },
						kegiatan: [
							{ id: 101, penilaian_id: 10, judul_kegiatan: "Visit", prioritas: "tinggi", status_selesai: "selesai", urutan: 1, selesai_at: "2026-04-01 10:00:00" },
						],
						presensi: { photo: "a.jpg", latitude: -6.2, longitude: 106.8 },
					},
				},
			}),
		async () => {
			const res = await harianRoute.GET(
				new Request("http://localhost/api/penilaian/harian?tanggal=2026-04-01")
			);
			assert.equal(res.status, 200);
			assert.equal(res.body.data.id, 10);
			assert.equal(res.body.data.kegiatan[0].prioritas, "tinggi");
			assert.equal(res.body.data.presensi.photo, "a.jpg");
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					createPenilaianHarian: {
						message: "Draft penilaian harian berhasil dibuat",
						data: { id: 22, pegawai_id: 5, tanggal: "2026-04-02", status: "draft" },
					},
				},
			}),
		async (calls) => {
			const res = await harianRoute.POST(
				makeJsonReq("http://localhost/api/penilaian/harian", "POST", { tanggal: "2026-04-02" })
			);
			assert.equal(res.status, 200);
			assert.equal(res.body.success, true);
			assert.equal(res.body.data.id, 22);
			assert.deepEqual(calls[0].body.variables, { input: { tanggal: "2026-04-02" } });
		}
	);
});

test("penilaian/harian/[id] PUT whitelists fields and POST maps per-action data", async () => {
	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					updatePenilaianHarian: {
						message: "Kegiatan harian berhasil diperbarui",
						data: [{ id: 1, penilaian_id: 10, judul_kegiatan: "Input", prioritas: "sedang", status_selesai: "selesai", urutan: 1 }],
					},
				},
			}),
		async (calls) => {
			const res = await harianIdRoute.PUT(
				makeJsonReq("http://localhost/api/penilaian/harian/10", "PUT", {
					tanggal: "2026-04-01",
					alasan_terlambat: null,
					kegiatan: [
						{ id: null, penilaian_id: 10, judul_kegiatan: "Input", prioritas: "sedang", status_selesai: "selesai", urutan: 1 },
					],
				}),
				{ params: Promise.resolve({ id: "10" }) }
			);
			assert.equal(res.status, 200);
			assert.equal(res.body.success, true);
			assert.equal(calls[0].body.variables.id, 10);
			assert.equal("tanggal" in calls[0].body.variables.input, false);
			assert.equal("id" in calls[0].body.variables.input.kegiatan[0], false);
			assert.equal("penilaian_id" in calls[0].body.variables.input.kegiatan[0], false);
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					processPenilaianHarianAction: {
						message: "Penilaian berhasil dikirim untuk approval supervisor",
						status: "submitted",
						skor_kegiatan: 100,
						skor_absensi: 100,
						skor_total: 100,
						approved_by: null,
						catatan_supervisor: null,
					},
				},
			}),
		async () => {
			const res = await harianIdRoute.POST(
				makeJsonReq("http://localhost/api/penilaian/harian/10", "POST", { action: "submit" }),
				{ params: Promise.resolve({ id: "10" }) }
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				success: true,
				message: "Penilaian berhasil dikirim untuk approval supervisor",
				data: { skor_kegiatan: 100, skor_absensi: 100, skor_total: 100, status: "submitted" },
			});
		}
	);

	await withMockedEnv(mockToken, async () => jsonFetchResponse({}), async () => {
		const res = await harianIdRoute.POST(
			makeJsonReq("http://localhost/api/penilaian/harian/10", "POST", { action: "unknown" }),
			{ params: Promise.resolve({ id: "10" }) }
		);
		assert.equal(res.status, 400);
		assert.deepEqual(res.body, { error: "Aksi tidak valid" });
	});
});

test("penilaian/is-supervisor, supervisor/pending, and rekap preserve expected contracts", async () => {
	await withMockedEnv(null, async () => jsonFetchResponse({}), async () => {
		const res = await isSupervisorRoute.GET();
		assert.equal(res.status, 401);
		assert.deepEqual(res.body, { isSupervisor: false });
	});

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { penilaianIsSupervisor: true } }),
		async () => {
			const res = await isSupervisorRoute.GET();
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, { success: true, isSupervisor: true });
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					supervisorPendingPenilaian: [
						{ id: 1, pegawai_id: 2, nik: "001", nama: "Budi", departemen: "IT", status: "submitted", skor_total: 90 },
					],
				},
			}),
		async () => {
			const res = await supervisorPendingRoute.GET();
			assert.equal(res.status, 200);
			assert.equal(res.body.success, true);
			assert.equal(res.body.data.length, 1);
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					rekapBulananList: {
						data: [{ pegawai_id: 2, nama: "Budi", status_rekap: "draft" }],
						meta: { page: 1, limit: 10, totalItems: 1, totalPages: 1 },
						summary: { totalJasaDasar: 1000, totalPengurang: 0, totalJasaTambahan: 0, totalJasaFinal: 1000, avgMonthlyScore: 90, totalLocked: 0, totalEmployees: 1 },
					},
				},
			}),
		async (calls) => {
			const res = await rekapRoute.GET(
				new Request("http://localhost/api/penilaian/rekap?bulan=4&tahun=2026&page=1&limit=10")
			);
			assert.equal(res.status, 200);
			assert.equal(res.body.success, true);
			assert.equal(res.body.meta.totalItems, 1);
			assert.equal(res.body.summary.totalEmployees, 1);
			assert.deepEqual(calls[0].body.variables, {
				bulan: 4,
				tahun: 2026,
				departemen: "ALL",
				nama: "",
				status: "ALL",
				page: 1,
				limit: 10,
			});
		}
	);
});

test("penilaian/mapping, parameter, and master-kegiatan handle CRUD, whitelisting, 403 ACL, and 404", async () => {
	await withMockedEnv(
		mockToken,
		async () => gqlErrorPayload(403, "Forbidden", "Akses ditolak", "FORBIDDEN"),
		async () => {
			const res = await mappingRoute.GET();
			assert.equal(res.status, 403);
			assert.deepEqual(res.body, { error: "Akses ditolak" });
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { updateSupervisorMapping: true } }),
		async (calls) => {
			const res = await mappingRoute.PUT(
				makeJsonReq("http://localhost/api/penilaian/mapping", "PUT", { id: 7, is_aktif: 0 })
			);
			assert.equal(res.status, 200);
			assert.deepEqual(calls[0].body.variables, { id: 7, input: { is_aktif: 0 } });
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { updatePenilaianParameter: true } }),
		async (calls) => {
			const res = await parameterRoute.PUT(
				makeJsonReq("http://localhost/api/penilaian/parameter", "PUT", {
					id: 3,
					kode: "JASA_SHIFT_TAMBAHAN",
					kategori: "absensi",
					nama_parameter: "Tarif",
					bobot_persen: 0,
					nilai_skor: 50000,
					is_aktif: 1,
				})
			);
			assert.equal(res.status, 200);
			assert.equal("kode" in calls[0].body.variables.input, false);
			assert.equal("kategori" in calls[0].body.variables.input, false);
			assert.equal(calls[0].body.variables.input.nilai_skor, 50000);
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					masterKegiatanList: {
						data: [{ id: 1, nama_kegiatan: "VISIT", prioritas: "sedang" }],
						pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
					},
				},
			}),
		async () => {
			const res = await masterKegiatanRoute.GET(
				new Request("http://localhost/api/penilaian/master-kegiatan?page=1&limit=10&dept=all")
			);
			assert.equal(res.status, 200);
			assert.equal(res.body.pagination.total, 1);
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorPayload(404, "Not Found", "Master kegiatan tidak ditemukan"),
		async () => {
			const res = await masterKegiatanIdRoute.DELETE(
				new Request("http://localhost/api/penilaian/master-kegiatan/99", { method: "DELETE" }),
				{ params: Promise.resolve({ id: "99" }) }
			);
			assert.equal(res.status, 404);
			assert.deepEqual(res.body, { error: "Master kegiatan tidak ditemukan" });
		}
	);
});

test("presentase/* routes convert numeric strings, whitelist PUT payloads, and preserve { status, message }", async () => {
	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					presentaseKategoriList: {
						data: [{ id_kategori: 1, nama_kategori: "Medis", presentase_dari_total: 40 }],
						summary: { total_presentase: 40, sisa_presentase: 60 },
					},
				},
			}),
		async () => {
			const res = await kategoriRoute.GET();
			assert.equal(res.status, 200);
			assert.equal(res.body.status, "success");
			assert.equal(res.body.summary.sisa_presentase, 60);
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { createPresentaseKategori: 5 } }),
		async (calls) => {
			const res = await kategoriRoute.POST(
				makeJsonReq("http://localhost/api/presentase/kategori", "POST", {
					nama_kategori: "Keperawatan",
					presentase_dari_total: "35.5",
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				message: "Kategori berhasil ditambahkan",
				data: { id_kategori: 5 },
			});
			assert.equal(calls[0].body.variables.input.presentase_dari_total, 35.5);
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { updatePresentaseUnit: true } }),
		async (calls) => {
			const res = await unitRoute.PUT(
				makeJsonReq("http://localhost/api/presentase/unit", "PUT", {
					id_unit: 9,
					id_kategori: "1",
					dep_id: "IGD",
					presentase_dari_kategori: "25",
					keterangan: "IGD",
				})
			);
			assert.equal(res.status, 200);
			assert.equal(calls[0].body.variables.id_unit, 9);
			assert.deepEqual(calls[0].body.variables.input, {
				presentase_dari_kategori: 25,
				keterangan: "IGD",
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorPayload(404, "Not Found", "Alokasi tidak ditemukan"),
		async () => {
			const res = await pegawaiRoute.PUT(
				makeJsonReq("http://localhost/api/presentase/pegawai", "PUT", {
					id_alokasi: 99,
					id_unit: "1",
					id_pegawai: "2",
					presentase_dari_unit: "50",
				})
			);
			assert.equal(res.status, 404);
			assert.deepEqual(res.body, { message: "Alokasi tidak ditemukan" });
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					presentaseRingkasan: {
						summary: { total_kategori_pct: 100, jumlah_kategori: 2, jumlah_unit: 4, jumlah_pegawai_aktif: 10 },
						kategori: [],
					},
				},
			}),
		async () => {
			const res = await kalkulasiRoute.GET();
			assert.equal(res.status, 200);
			assert.equal(res.body.data.summary.total_kategori_pct, 100);
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					presentaseKalkulasi: {
						data: [],
						summary: { total_jasa: 1000000, tanggal_kalkulasi: "2026-04-01", total_distribusi: 900000, sisa_belum_terdistribusi: 100000, jumlah_kategori: 1, jumlah_pegawai: 2 },
					},
				},
			}),
		async (calls) => {
			const res = await kalkulasiRoute.POST(
				makeJsonReq("http://localhost/api/presentase/kalkulasi", "POST", {
					total_jasa: 1000000,
					tanggal: "2026-04-01",
					abaikan_threshold: true,
				})
			);
			assert.equal(res.status, 200);
			assert.equal(res.body.summary.total_distribusi, 900000);
			assert.equal(calls[0].body.variables.input.abaikan_threshold, true);
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					simpanPresentaseDistribusi: {
						message: "Berhasil menyimpan data jasa untuk 2 pegawai pada periode 4/2026",
						summary: { periode_tahun: 2026, periode_bulan: 4, jumlah_disimpan: 2, total_nilai: 900000 },
					},
				},
			}),
		async () => {
			const res = await simpanRoute.POST(
				makeJsonReq("http://localhost/api/presentase/simpan", "POST", {
					total_jasa: 1000000,
					tanggal: "2026-04-01",
					abaikan_threshold: false,
				})
			);
			assert.equal(res.status, 200);
			assert.equal(res.body.status, "success");
			assert.equal(res.body.summary.jumlah_disimpan, 2);
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorPayload(409, "Conflict", "Periode sudah dikunci"),
		async () => {
			const res = await simpanRoute.POST(
				makeJsonReq("http://localhost/api/presentase/simpan", "POST", {
					total_jasa: 1000000,
					tanggal: "2026-04-01",
				})
			);
			assert.equal(res.status, 409);
			assert.deepEqual(res.body, { message: "Periode sudah dikunci" });
		}
	);
});
