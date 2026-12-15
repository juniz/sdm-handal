import test from "node:test";
import assert from "node:assert/strict";
import module from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");

const mockToken = "test-jwt-token";

// Mock next/server, next/headers, and @/ alias before importing Next.js route modules.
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

const { gqlServer } = await import("../../src/lib/gql-server.js");
const pegawaiRoute = await import("../../src/app/api/pegawai/route.js");
const itEmployeesRoute = await import("../../src/app/api/it-employees/route.js");
const pegawaiManajemenRoute = await import("../../src/app/api/pegawai-manajemen/route.js");
const pegawaiManajemenIdRoute = await import("../../src/app/api/pegawai-manajemen/[id]/route.js");
const nextNikRoute = await import("../../src/app/api/pegawai-manajemen/next-nik/route.js");
const pendidikanRoute = await import("../../src/app/api/pegawai-manajemen/pendidikan/route.js");
const emergencyIndexRoute = await import("../../src/app/api/pegawai-manajemen/emergency-index/route.js");
const jnjJabatanRoute = await import("../../src/app/api/pegawai-manajemen/jnj-jabatan/route.js");
const kelompokJabatanRoute = await import("../../src/app/api/pegawai-manajemen/kelompok-jabatan/route.js");
const resikoKerjaRoute = await import("../../src/app/api/pegawai-manajemen/resiko-kerja/route.js");
const thresholdRoute = await import("../../src/app/api/pegawai-manajemen/threshold/route.js");
const thresholdIdRoute = await import("../../src/app/api/pegawai-manajemen/threshold/[id]/route.js");
const evaluasiKinerjaRoute = await import("../../src/app/api/pegawai-manajemen/evaluasi-kinerja/route.js");
const evaluasiPegawaiRoute = await import("../../src/app/api/pegawai-manajemen/evaluasi-kinerja-pegawai/route.js");
const pencapaianKinerjaRoute = await import("../../src/app/api/pegawai-manajemen/pencapaian-kinerja/route.js");
const pencapaianPegawaiRoute = await import("../../src/app/api/pegawai-manajemen/pencapaian-kinerja-pegawai/route.js");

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

function gqlErrorResponsePayload(statusCode, errorName, message, code = "INTERNAL_SERVER_ERROR") {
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

test("gqlServer classifies 403 Forbidden, 404 NotFound, and 409 Conflict errors", async () => {
	await withMockedEnv(
		mockToken,
		async () => gqlErrorResponsePayload(403, "Forbidden", "Akses ditolak", "FORBIDDEN"),
		async () => {
			await assert.rejects(
				() => gqlServer("query { pegawaiManajemenNextNik { nextNik } }"),
				(err) => err.status === 403 && err.message === "Akses ditolak"
			);
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorResponsePayload(404, "Not Found", "Pegawai tidak ditemukan"),
		async () => {
			await assert.rejects(
				() => gqlServer("query { pegawaiManajemenDetail(id: 999) { id } }"),
				(err) => err.status === 404 && err.message === "Pegawai tidak ditemukan"
			);
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorResponsePayload(409, "Conflict", "NIK sudah terdaftar"),
		async () => {
			await assert.rejects(
				() => gqlServer("mutation { createPegawaiManajemen(input: {}) }"),
				(err) => err.status === 409 && err.message === "NIK sudah terdaftar"
			);
		}
	);
});

test("pegawai and it-employees preserve combobox/IT shapes and 401/403 error bodies", async () => {
	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					pegawaiCombobox: [
						{ id: 7, nik: "1001", nama: "Budi", departemen: "IGD", namaDepartemen: "IGD" },
					],
				},
			}),
		async (calls) => {
			const res = await pegawaiRoute.GET(new Request("http://localhost/api/pegawai?dep_id=IGD"));
			assert.equal(res.status, 200);
			assert.equal(calls[0].body.variables.depId, "IGD");
			assert.deepEqual(res.body, {
				status: "success",
				message: "Data pegawai berhasil diambil",
				data: [{ id: 7, value: "1001", label: "Budi", departemen: "IGD", nama_departemen: "IGD" }],
			});
		}
	);

	await withMockedEnv(null, async () => jsonFetchResponse({}), async () => {
		const res = await pegawaiRoute.GET(new Request("http://localhost/api/pegawai"));
		assert.equal(res.status, 401);
		assert.deepEqual(res.body, { status: "error", message: "Unauthorized" });
	});

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					itEmployees: [{ nik: "2001", nama: "Andi", departemenName: "IT", activeTickets: 3 }],
				},
			}),
		async () => {
			const res = await itEmployeesRoute.GET();
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				data: [{ nik: "2001", nama: "Andi", departemen_name: "IT", active_tickets: 3 }],
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			gqlErrorResponsePayload(403, "Forbidden", "Akses ditolak - Hanya untuk departemen IT"),
		async () => {
			const res = await itEmployeesRoute.GET();
			assert.equal(res.status, 403);
			assert.deepEqual(res.body, {
				status: "error",
				error: "Akses ditolak - Hanya untuk departemen IT",
			});
		}
	);
});

test("pegawai-manajemen GET forwards limit=1000, filters, and maps snake_case payload + meta + stats", async () => {
	const itemDto = {
		id: 12,
		nik: "TKK0000012",
		nama: "Siti",
		jk: "Wanita",
		jbtn: "Perawat",
		jnjJabatan: "J1",
		kodeKelompok: "K1",
		kodeResiko: "R1",
		kodeEmergency: "E1",
		departemen: "IGD",
		bidang: "Medis",
		sttsWp: "K/0",
		sttsKerja: "POL",
		npwp: "123",
		pendidikan: "S1",
		gapok: 5000000,
		tmpLahir: "Jakarta",
		tglLahir: "1995-01-01",
		alamat: "Jl. Mawar",
		kota: "Jakarta",
		mulaiKerja: "2020-01-01",
		msKerja: "FT>1",
		indexins: "IGD",
		bpd: "BRI",
		rekening: "999",
		sttsAktif: "AKTIF",
		wajibmasuk: 22,
		pengurang: 0,
		indek: 1,
		mulaiKontrak: null,
		cutiDiambil: 2,
		dankes: 10000,
		photo: null,
		noKtp: "3171",
		namaDepartemen: "IGD",
		totalIndexRemunerasi: 80.5,
		namaSttsKerja: "POLRI",
		namaPangkat: "Pelaksana",
		thresholdPersen: 100,
		bobotJabatan: 35,
		bobotPersonal: 65,
		jnjIndek: 10,
		kelIndek: 20,
		resIndek: 5,
		emIndek: 5,
		pendIndek: 15,
		evalIndek: 10,
		capaiIndek: 15.5,
		remunerasiPercentage: "80.50",
	};

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					pegawaiManajemenList: {
						data: [itemDto],
						pagination: { page: 1, limit: 1000, total: 1, totalPages: 1 },
						meta: { totalAggregateIndex: 80.5 },
						stats: { totalAktif: 10, polri: 4, pns: 3, nonPnsPolri: 3 },
					},
				},
			}),
		async (calls) => {
			const res = await pegawaiManajemenRoute.GET(
				new Request(
					"http://localhost/api/pegawai-manajemen?limit=1000&stts_aktif=AKTIF&jenis_pegawai=POLRI&search=Siti"
				)
			);
			assert.equal(res.status, 200);
			assert.deepEqual(calls[0].body.variables, {
				filter: { sttsAktif: "AKTIF", jenisPegawai: "POLRI", search: "Siti" },
				page: 1,
				limit: 1000,
			});
			assert.equal(res.body.status, "success");
			assert.equal(res.body.data[0].jnj_jabatan, "J1");
			assert.equal(res.body.data[0].remunerasi_percentage, "80.50");
			assert.deepEqual(res.body.meta, { total_aggregate_index: 80.5 });
			assert.deepEqual(res.body.stats, {
				total_aktif: 10,
				polri: 4,
				pns: 3,
				non_pns_polri: 3,
			});
			assert.deepEqual(res.body.pagination, {
				page: 1,
				limit: 1000,
				total: 1,
				totalPages: 1,
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorResponsePayload(403, "Forbidden", "Akses ditolak"),
		async () => {
			const res = await pegawaiManajemenRoute.GET(
				new Request("http://localhost/api/pegawai-manajemen")
			);
			assert.equal(res.status, 403);
			assert.deepEqual(res.body, { message: "Akses ditolak" });
		}
	);
});

test("pegawai-manajemen POST/PUT/DELETE, [id], and next-nik preserve validation, types, and errors", async () => {
	await withMockedEnv(mockToken, async () => jsonFetchResponse({}), async (calls) => {
		const res = await pegawaiManajemenRoute.POST(
			makeJsonReq("http://localhost/api/pegawai-manajemen", "POST", {
				nik: "TKK0000099",
				nama: "Ani",
				jbtn: "Staf",
				departemen: "IT",
			})
		);
		assert.equal(res.status, 400);
		assert.deepEqual(res.body, { message: "Tanggal lahir dan mulai kerja wajib diisi" });
		assert.equal(calls.length, 0);
	});

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { createPegawaiManajemen: true } }),
		async (calls) => {
			const res = await pegawaiManajemenRoute.POST(
				makeJsonReq("http://localhost/api/pegawai-manajemen", "POST", {
					nik: "TKK0000099",
					nama: "Ani",
					jbtn: "Staf",
					departemen: "IT",
					tgl_lahir: "1998-05-01",
					mulai_kerja: "2024-01-01",
					gapok: "3500000",
					wajibmasuk: "22",
					jk: "",
				})
			);
			assert.equal(res.status, 200);
			assert.equal(calls[0].body.variables.input.gapok, 3500000);
			assert.equal(calls[0].body.variables.input.wajibmasuk, 22);
			assert.equal(calls[0].body.variables.input.indexins, "IT");
			assert.equal(calls[0].body.variables.input.jk, undefined);
			assert.deepEqual(res.body, { status: "success", message: "Pegawai berhasil ditambahkan" });
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorResponsePayload(409, "Conflict", "NIK sudah terdaftar"),
		async () => {
			const res = await pegawaiManajemenRoute.POST(
				makeJsonReq("http://localhost/api/pegawai-manajemen", "POST", {
					nik: "TKK0000099",
					nama: "Ani",
					jbtn: "Staf",
					departemen: "IT",
					tgl_lahir: "1998-05-01",
					mulai_kerja: "2024-01-01",
				})
			);
			assert.equal(res.status, 409);
			assert.deepEqual(res.body, { message: "NIK sudah terdaftar" });
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { updatePegawaiManajemen: true } }),
		async (calls) => {
			const res = await pegawaiManajemenRoute.PUT(
				makeJsonReq("http://localhost/api/pegawai-manajemen", "PUT", {
					id: 5,
					nama: "Ani Baru",
					tgl_lahir: null,
					mulai_kontrak: "",
					nama_departemen: "Ignored",
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(calls[0].body.variables, {
				id: 5,
				input: { nama: "Ani Baru", mulaiKontrak: null },
			});
			assert.deepEqual(res.body, { status: "success", message: "Pegawai berhasil diupdate" });
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorResponsePayload(404, "Not Found", "Pegawai tidak ditemukan"),
		async () => {
			const res = await pegawaiManajemenRoute.DELETE(
				new Request("http://localhost/api/pegawai-manajemen?id=999", { method: "DELETE" })
			);
			assert.equal(res.status, 404);
			assert.deepEqual(res.body, { message: "Pegawai tidak ditemukan" });
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					pegawaiManajemenDetail: {
						id: 5,
						nik: "TKK0000005",
						nama: "Budi",
						jk: "Pria",
						jbtn: "Dokter",
						jnjJabatan: "J1",
						kodeKelompok: "K1",
						kodeResiko: "R1",
						kodeEmergency: "E1",
						departemen: "IGD",
						bidang: "Medis",
						sttsWp: "K/1",
						sttsKerja: "PNS",
						npwp: "",
						pendidikan: "S2",
						gapok: 6000000,
						tmpLahir: "Bandung",
						tglLahir: "1990-02-02",
						alamat: "Jl. A",
						kota: "Bandung",
						mulaiKerja: "2018-03-01",
						msKerja: "FT>1",
						indexins: "IGD",
						bpd: "BRI",
						rekening: "123",
						sttsAktif: "AKTIF",
						wajibmasuk: 20,
						pengurang: 0,
						indek: 2,
						mulaiKontrak: null,
						cutiDiambil: 0,
						dankes: 0,
						photo: null,
						noKtp: "3273",
						namaDepartemen: "IGD",
						totalIndexRemunerasi: 50,
					},
				},
			}),
		async () => {
			const res = await pegawaiManajemenIdRoute.GET(
				new Request("http://localhost/api/pegawai-manajemen/5"),
				{ params: Promise.resolve({ id: "5" }) }
			);
			assert.equal(res.status, 200);
			assert.equal(res.body.data.total_index_remunerasi, 50);
			assert.equal(res.body.data.no_ktp, "3273");
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { pegawaiManajemenNextNik: { nextNik: "TKK0000100" } } }),
		async () => {
			const res = await nextNikRoute.GET();
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, { status: "success", data: { nextNik: "TKK0000100" } });
		}
	);
});

test("remunerasi routes (pendidikan, emergency, jnj, kelompok, resiko, threshold) map fields and errors", async () => {
	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: { pendidikanList: [{ tingkat: "S1", indek: 5, gapok1: 1000, kenaikan: 100, maksimal: 10 }] },
			}),
		async () => {
			const res = await pendidikanRoute.GET();
			assert.equal(res.status, 200);
			assert.deepEqual(res.body.data, [{ tingkat: "S1", indek: 5, gapok1: 1000, kenaikan: 100, maksimal: 10 }]);
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorResponsePayload(409, "Conflict", "Pendidikan sedang digunakan oleh data pegawai"),
		async () => {
			const res = await pendidikanRoute.DELETE(
				new Request("http://localhost/api/pegawai-manajemen/pendidikan?tingkat=S1", { method: "DELETE" })
			);
			assert.equal(res.status, 409);
			assert.deepEqual(res.body, { message: "Pendidikan sedang digunakan oleh data pegawai" });
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: { emergencyIndexList: [{ kodeEmergency: "E1", namaEmergency: "Tinggi", indek: 3 }] },
			}),
		async () => {
			const res = await emergencyIndexRoute.GET();
			assert.deepEqual(res.body, {
				status: "success",
				data: [{ kode_emergency: "E1", nama_emergency: "Tinggi", indek: 3 }],
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { createKelompokJabatan: true } }),
		async (calls) => {
			const res = await kelompokJabatanRoute.POST(
				makeJsonReq("http://localhost/api/pegawai-manajemen/kelompok-jabatan", "POST", {
					kode_kelompok: "K1",
					nama_kelompok: "Medis",
					indek: "4",
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(calls[0].body.variables.input, {
				kodeKelompok: "K1",
				namaKelompok: "Medis",
				indek: 4,
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { updateResikoKerja: true } }),
		async () => {
			const res = await resikoKerjaRoute.PUT(
				makeJsonReq("http://localhost/api/pegawai-manajemen/resiko-kerja", "PUT", {
					kode_resiko: "R1",
					indek: 2,
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, { status: "success", message: "Resiko kerja berhasil diupdate" });
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { createJnjJabatan: true } }),
		async (calls) => {
			const res = await jnjJabatanRoute.POST(
				makeJsonReq("http://localhost/api/pegawai-manajemen/jnj-jabatan", "POST", {
					kode: "J1",
					nama: "Madya",
					tnj: "150000.5",
					indek: "3",
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(calls[0].body.variables.input, {
				kode: "J1",
				nama: "Madya",
				tnj: 150000.5,
				indek: 3,
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					thresholdList: {
						data: [
							{
								idThreshold: 1,
								kodeKelompok: "K1",
								thresholdPersen: 85,
								bobotJabatan: 35,
								bobotPersonal: 65,
								keterangan: "Ok",
								status: 1,
								createdAt: "2026-01-01T00:00:00.000Z",
								updatedAt: "2026-01-01T00:00:00.000Z",
								namaKelompok: "Medis",
								indek: 4,
							},
						],
						pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
					},
				},
			}),
		async () => {
			const res = await thresholdRoute.GET(
				new Request("http://localhost/api/pegawai-manajemen/threshold?search=Medis")
			);
			assert.equal(res.status, 200);
			assert.equal(res.body.data[0].id_threshold, 1);
			assert.equal(res.body.data[0].threshold_persen, 85);
			assert.equal(res.body.pagination.totalPages, 1);
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { updateThreshold: true } }),
		async (calls) => {
			const res = await thresholdIdRoute.PUT(
				makeJsonReq("http://localhost/api/pegawai-manajemen/threshold/1", "PUT", {
					id_threshold: 1,
					nama_kelompok: "Medis",
					threshold_persen: "90.5",
					bobot_jabatan: "40",
					bobot_personal: "60",
					status: "1",
				}),
				{ params: Promise.resolve({ id: "1" }) }
			);
			assert.equal(res.status, 200);
			assert.deepEqual(calls[0].body.variables, {
				id: 1,
				input: { thresholdPersen: 90.5, bobotJabatan: 40, bobotPersonal: 60, status: 1 },
			});
		}
	);
});

test("kinerja master and pegawai routes parse numeric strings, respect limit defaults, and handle errors", async () => {
	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					evaluasiKinerjaList: [{ kodeEvaluasi: "EV1", namaEvaluasi: "Baik", indek: 10 }],
				},
			}),
		async () => {
			const res = await evaluasiKinerjaRoute.GET();
			assert.deepEqual(res.body, {
				status: "success",
				data: [{ kode_evaluasi: "EV1", nama_evaluasi: "Baik", indek: 10 }],
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					evaluasiKinerjaPegawaiList: [
						{
							id: 5,
							kodeEvaluasi: "EV1",
							tahun: 2026,
							bulan: 12,
							keterangan: "Bagus",
							namaPegawai: "Budi",
							nik: "1001",
							namaEvaluasi: "Baik",
							indek: 10,
						},
					],
				},
			}),
		async (calls) => {
			const res = await evaluasiPegawaiRoute.GET(
				new Request("http://localhost/api/pegawai-manajemen/evaluasi-kinerja-pegawai?tahun=2026&bulan=12")
			);
			assert.equal(res.status, 200);
			assert.deepEqual(calls[0].body.variables, {
				filter: { tahun: 2026, bulan: 12 },
				page: 1,
			});
			assert.equal(res.body.data[0].kode_evaluasi, "EV1");
			assert.equal(res.body.data[0].nama_pegawai, "Budi");
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { createEvaluasiKinerjaPegawai: true } }),
		async (calls) => {
			const res = await evaluasiPegawaiRoute.POST(
				makeJsonReq("http://localhost/api/pegawai-manajemen/evaluasi-kinerja-pegawai", "POST", {
					id: "5",
					kode_evaluasi: "EV1",
					tahun: "2026",
					bulan: "12",
					keterangan: "Catatan",
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(calls[0].body.variables.input, {
				id: 5,
				kodeEvaluasi: "EV1",
				tahun: 2026,
				bulan: 12,
				keterangan: "Catatan",
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { pencapaianKinerjaList: [] } }),
		async () => {
			const res = await pencapaianKinerjaRoute.GET();
			assert.equal(res.status, 200);
		}
	);

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { pencapaianKinerjaPegawaiList: [] } }),
		async (calls) => {
			const res = await pencapaianPegawaiRoute.GET(
				new Request("http://localhost/api/pegawai-manajemen/pencapaian-kinerja-pegawai?id=5")
			);
			assert.equal(res.status, 200);
			assert.deepEqual(calls[0].body.variables, {
				filter: { id: 5 },
				page: 1,
				limit: 20,
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorResponsePayload(404, "Not Found", "Pencapaian pegawai tidak ditemukan"),
		async () => {
			const res = await pencapaianPegawaiRoute.DELETE(
				new Request(
					"http://localhost/api/pegawai-manajemen/pencapaian-kinerja-pegawai?id=5&kode_pencapaian=P1&tahun=2026&bulan=12",
					{ method: "DELETE" }
				)
			);
			assert.equal(res.status, 404);
			assert.deepEqual(res.body, { message: "Pencapaian pegawai tidak ditemukan" });
		}
	);
});
