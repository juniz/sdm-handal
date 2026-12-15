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

const attendanceHistoryRoute = await import("../../src/app/api/attendance/history/route.js");
const cutiRoute = await import("../../src/app/api/cuti/route.js");
const izinRoute = await import("../../src/app/api/izin/route.js");
const tudinRoute = await import("../../src/app/api/pengajuan-tukar-dinas/route.js");
const monitoringRoute = await import("../../src/app/api/it/attendance-monitoring/route.js");
const monthlyReportRoute = await import("../../src/app/api/reports/monthly-attendance/route.js");
const deteksiCutiRoute = await import("../../src/app/api/it/deteksi-cuti/route.js");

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

test("attendance/history GET proxies attendanceHistory, ignores nik query, and preserves error shapes", async () => {
	await withMockedEnv(null, async () => jsonFetchResponse({}), async (calls) => {
		const res = await attendanceHistoryRoute.GET(
			new Request("http://localhost/api/attendance/history")
		);
		assert.equal(res.status, 401);
		assert.deepEqual(res.body, { error: "Unauthorized" });
		assert.equal(calls.length, 0);
	});

	const sampleRows = [
		{
			id: 12,
			shift: "Pagi",
			jam_datang: "2026-12-15 07:01:00",
			jam_pulang: null,
			status: "Tepat Waktu",
			keterlambatan: "0",
			durasi: null,
			photo: "/uploads/attendance/a.jpg",
			nama: "Siti",
			nik: "1001",
			departemen: "IGD",
			jnj_jabatan: "Perawat",
		},
	];

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { attendanceHistory: sampleRows } }),
		async (calls) => {
			const res = await attendanceHistoryRoute.GET(
				new Request("http://localhost/api/attendance/history?nik=9999")
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: 200,
				message: "Data presensi berhasil diambil",
				data: sampleRows,
			});
			assert.deepEqual(calls[0].body.variables, {});
			assert.equal(calls[0].headers.Authorization, `Bearer ${mockToken}`);
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorPayload(404, "Not Found", "Data pegawai tidak ditemukan"),
		async () => {
			const res = await attendanceHistoryRoute.GET(
				new Request("http://localhost/api/attendance/history")
			);
			assert.equal(res.status, 404);
			assert.deepEqual(res.body, { error: "Data pegawai tidak ditemukan" });
		}
	);
});

test("cuti GET/POST/DELETE proxy cutiList/createCuti/deleteCuti, omit nik, and preserve {status, message, data, meta}", async () => {
	await withMockedEnv(null, async () => jsonFetchResponse({}), async () => {
		const res = await cutiRoute.GET(new Request("http://localhost/api/cuti"));
		assert.equal(res.status, 401);
		assert.deepEqual(res.body, { status: "error", message: "Unauthorized" });
	});

	await withMockedEnv(mockToken, async () => jsonFetchResponse({}), async (calls) => {
		const res = await cutiRoute.GET(new Request("http://localhost/api/cuti?page=abc"));
		assert.equal(res.status, 400);
		assert.deepEqual(res.body, { status: "error", message: "Parameter paginasi tidak valid" });
		assert.equal(calls.length, 0);
	});

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					cutiList: {
						data: [
							{
								no_pengajuan: "PC20261215001",
								tanggal: "2026-12-15",
								tanggal_awal: "2026-12-20",
								tanggal_akhir: "2026-12-21",
								nik: "1001",
								urgensi: "Tahunan",
								alamat: "Bandung",
								jumlah: 2,
								kepentingan: "Acara keluarga",
								nik_pj: "1002",
								status: "Proses Pengajuan",
								nama_pegawai: "Siti",
								nama_pj: "Budi",
							},
						],
						meta: {
							total: 1,
							totalPages: 1,
							currentPage: 1,
							perPage: 10,
							from: 1,
							to: 1,
						},
					},
				},
			}),
		async (calls) => {
			const res = await cutiRoute.GET(
				new Request(
					"http://localhost/api/cuti?nik=9999&start_date=2026-12-01&end_date=2026-12-31&page=1&limit=10"
				)
			);
			assert.equal(res.status, 200);
			assert.equal(res.body.status, "success");
			assert.equal(res.body.message, "Data pengajuan cuti berhasil diambil");
			assert.equal(res.body.data.length, 1);
			assert.equal(res.body.meta.total, 1);
			assert.deepEqual(calls[0].body.variables, {
				filter: {
					page: 1,
					limit: 10,
					start_date: "2026-12-01",
					end_date: "2026-12-31",
				},
			});
			assert.equal("nik" in calls[0].body.variables.filter, false);
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					createCuti: {
						no_pengajuan: "PC20261215002",
						message: "Pengajuan cuti berhasil disimpan",
					},
				},
			}),
		async (calls) => {
			const res = await cutiRoute.POST(
				makeJsonReq("http://localhost/api/cuti", "POST", {
					nik: "9999",
					tanggal_awal: "2026-12-20",
					tanggal_akhir: "2026-12-21",
					urgensi: "Tahunan",
					kepentingan: "Keluarga",
					alamat: "Bandung",
					nik_pj: "1002",
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				message: "Pengajuan cuti berhasil disimpan",
				data: { no_pengajuan: "PC20261215002" },
			});
			assert.equal("nik" in calls[0].body.variables.input, false);
			assert.deepEqual(calls[0].body.variables.input, {
				tanggal_awal: "2026-12-20",
				tanggal_akhir: "2026-12-21",
				urgensi: "Tahunan",
				kepentingan: "Keluarga",
				alamat: "Bandung",
				nik_pj: "1002",
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorPayload(409, "Conflict", "Nomor pengajuan duplikat", "CONFLICT"),
		async () => {
			const res = await cutiRoute.POST(
				makeJsonReq("http://localhost/api/cuti", "POST", {
					tanggal_awal: "2026-12-20",
					tanggal_akhir: "2026-12-21",
					urgensi: "Tahunan",
					kepentingan: "Keluarga",
					alamat: "Bandung",
					nik_pj: "1002",
				})
			);
			assert.equal(res.status, 409);
			assert.deepEqual(res.body, { status: "error", message: "Nomor pengajuan duplikat" });
		}
	);

	await withMockedEnv(
		mockToken,
		async () => gqlErrorPayload(404, "Not Found", "Pengajuan cuti tidak ditemukan"),
		async () => {
			const res = await cutiRoute.DELETE(
				new Request("http://localhost/api/cuti?no_pengajuan=PC000", { method: "DELETE" })
			);
			assert.equal(res.status, 404);
			assert.deepEqual(res.body, {
				status: "error",
				message: "Pengajuan cuti tidak ditemukan",
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					deleteCuti: { success: true, message: "Pengajuan cuti berhasil dihapus" },
				},
			}),
		async (calls) => {
			const res = await cutiRoute.DELETE(
				new Request("http://localhost/api/cuti?no_pengajuan=PC20261215002", {
					method: "DELETE",
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				message: "Pengajuan cuti berhasil dihapus",
			});
			assert.deepEqual(calls[0].body.variables, { no_pengajuan: "PC20261215002" });
		}
	);
});

test("izin GET/POST/DELETE proxy izinList/createIzin/deleteIzin, omit nik, and handle 400/401/404", async () => {
	await withMockedEnv(null, async () => jsonFetchResponse({}), async () => {
		const res = await izinRoute.POST(
			makeJsonReq("http://localhost/api/izin", "POST", {})
		);
		assert.equal(res.status, 401);
		assert.deepEqual(res.body, { status: "error", message: "Unauthorized" });
	});

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					izinList: {
						data: [
							{
								no_pengajuan: "PI20261215001",
								tanggal: "2026-12-15",
								tanggal_awal: "2026-12-16",
								tanggal_akhir: "2026-12-16",
								nik: "1001",
								urgensi: "Dinas Luar Kota",
								kepentingan: "Rapat",
								jumlah: 1,
								nik_pj: "1002",
								status: "Disetujui",
								nama_pegawai: "Siti",
								nama_pj: "Budi",
							},
						],
						meta: {
							total: 1,
							totalPages: 1,
							currentPage: 1,
							perPage: 10,
							from: 1,
							to: 1,
						},
					},
				},
			}),
		async (calls) => {
			const res = await izinRoute.GET(
				new Request(
					"http://localhost/api/izin?nik=9999&status=Disetujui&start_date=2026-12-01&page=1&limit=10"
				)
			);
			assert.equal(res.status, 200);
			assert.equal(res.body.status, "success");
			assert.equal(res.body.data[0].no_pengajuan, "PI20261215001");
			assert.deepEqual(calls[0].body.variables, {
				filter: {
					page: 1,
					limit: 10,
					start_date: "2026-12-01",
					status: "Disetujui",
				},
			});
			assert.equal("nik" in calls[0].body.variables.filter, false);
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					createIzin: {
						no_pengajuan: "PI20261215002",
						message: "Pengajuan izin berhasil disimpan",
					},
				},
			}),
		async (calls) => {
			const res = await izinRoute.POST(
				makeJsonReq("http://localhost/api/izin", "POST", {
					nik: "9999",
					tanggal_awal: "2026-12-18",
					tanggal_akhir: "2026-12-18",
					urgensi: "Dinas Dalam Kota",
					kepentingan: "Kunjungan",
					nik_pj: "1002",
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: "success",
				message: "Pengajuan izin berhasil disimpan",
				data: { no_pengajuan: "PI20261215002" },
			});
			assert.equal("nik" in calls[0].body.variables.input, false);
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			gqlErrorPayload(
				400,
				"Bad Request",
				"Tidak dapat menghapus pengajuan yang sudah disetujui",
				"BAD_USER_INPUT"
			),
		async () => {
			const res = await izinRoute.DELETE(
				new Request("http://localhost/api/izin?no_pengajuan=PI20261215001", {
					method: "DELETE",
				})
			);
			assert.equal(res.status, 400);
			assert.deepEqual(res.body, {
				status: "error",
				message: "Tidak dapat menghapus pengajuan yang sudah disetujui",
			});
		}
	);
});

test("pengajuan-tukar-dinas GET/POST/PUT/DELETE preserve contracts, alasan_ditolak=null, and 401/400/403/404", async () => {
	await withMockedEnv(null, async () => jsonFetchResponse({}), async () => {
		const res = await tudinRoute.GET(
			new Request("http://localhost/api/pengajuan-tukar-dinas")
		);
		assert.equal(res.status, 401);
		assert.deepEqual(res.body, { error: "Unauthorized" });
	});

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					pengajuanTukarDinasList: {
						data: [
							{
								no_pengajuan: "TD/20261215/001",
								tanggal: "2026-12-15",
								nik: "1001",
								tgl_dinas: "2026-12-20",
								shift1: "Pagi",
								nik_ganti: "1003",
								tgl_ganti: "2026-12-21",
								shift2: "Siang",
								nik_pj: "1002",
								kepentingan: "Urusan keluarga",
								status: "Proses Pengajuan",
								alasan_ditolak: null,
								nama_pemohon: "Siti",
								nama_pengganti: "Andi",
								nama_pj: "Budi",
							},
						],
					},
				},
			}),
		async () => {
			const res = await tudinRoute.GET(
				new Request("http://localhost/api/pengajuan-tukar-dinas")
			);
			assert.equal(res.status, 200);
			assert.equal(res.body.status, 200);
			assert.equal(res.body.message, "Data pengajuan tukar dinas berhasil diambil");
			assert.equal(res.body.data[0].alasan_ditolak, null);
		}
	);

	await withMockedEnv(mockToken, async () => jsonFetchResponse({}), async (calls) => {
		const res = await tudinRoute.POST(
			makeJsonReq("http://localhost/api/pengajuan-tukar-dinas", "POST", {
				tanggal: "2026-12-15",
				tgl_dinas: "2026-12-20",
				shift1: "Subuh",
				nik_ganti: "1003",
				tgl_ganti: "2026-12-21",
				shift2: "Siang",
				nik_pj: "1002",
				kepentingan: "Keperluan",
			})
		);
		assert.equal(res.status, 400);
		assert.deepEqual(res.body, {
			message: "Shift harus salah satu dari: Pagi, Siang, atau Malam",
		});
		assert.equal(calls.length, 0);
	});

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					createPengajuanTukarDinas: {
						id: 55,
						no_pengajuan: "TD/20261215/002",
						status: "Proses Pengajuan",
						message: "Pengajuan tukar dinas berhasil disubmit",
					},
				},
			}),
		async (calls) => {
			const res = await tudinRoute.POST(
				makeJsonReq("http://localhost/api/pengajuan-tukar-dinas", "POST", {
					nik: "9999",
					tanggal: "2026-12-15",
					tgl_dinas: "2026-12-20",
					shift1: "Pagi",
					nik_ganti: "1003",
					tgl_ganti: "2026-12-21",
					shift2: "Malam",
					nik_pj: "1002",
					kepentingan: "Keperluan",
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: 201,
				message: "Pengajuan tukar dinas berhasil disubmit",
				data: {
					id: 55,
					no_pengajuan: "TD/20261215/002",
					status: "Proses Pengajuan",
				},
			});
			assert.equal("nik" in calls[0].body.variables.input, false);
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			gqlErrorPayload(
				403,
				"Forbidden",
				"Hanya penanggung jawab (nik_pj) yang dapat mengupdate status pengajuan ini",
				"FORBIDDEN"
			),
		async () => {
			const res = await tudinRoute.PUT(
				makeJsonReq("http://localhost/api/pengajuan-tukar-dinas", "PUT", {
					no_pengajuan: "TD/20261215/002",
					status: "Ditolak",
					alasan_ditolak: "Bentrok jadwal",
				})
			);
			assert.equal(res.status, 403);
			assert.deepEqual(res.body, {
				message:
					"Hanya penanggung jawab (nik_pj) yang dapat mengupdate status pengajuan ini",
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					updatePengajuanTukarDinasStatus: {
						success: true,
						message: "Status pengajuan tukar dinas berhasil diupdate",
					},
				},
			}),
		async () => {
			const res = await tudinRoute.PUT(
				makeJsonReq("http://localhost/api/pengajuan-tukar-dinas", "PUT", {
					no_pengajuan: "TD/20261215/002",
					status: "Disetujui",
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: 200,
				message: "Status pengajuan tukar dinas berhasil diupdate",
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					deletePengajuanTukarDinas: {
						success: true,
						message: "Pengajuan tukar dinas berhasil dihapus",
					},
				},
			}),
		async (calls) => {
			const res = await tudinRoute.DELETE(
				makeJsonReq("http://localhost/api/pengajuan-tukar-dinas", "DELETE", {
					no_pengajuan: "TD/20261215/002",
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				status: 200,
				message: "Pengajuan tukar dinas berhasil dihapus",
			});
			assert.deepEqual(calls[0].body.variables, { no_pengajuan: "TD/20261215/002" });
		}
	);
});

test("it/attendance-monitoring GET proxies filter and preserves IT 403 message + response shape", async () => {
	await withMockedEnv(
		mockToken,
		async () =>
			gqlErrorPayload(
				403,
				"Forbidden",
				"Akses ditolak. Hanya untuk departemen IT.",
				"FORBIDDEN"
			),
		async () => {
			const res = await monitoringRoute.GET(
				new Request("http://localhost/api/it/attendance-monitoring")
			);
			assert.equal(res.status, 403);
			assert.deepEqual(res.body, { error: "Akses ditolak. Hanya untuk departemen IT." });
		}
	);

	const monitoringPayload = {
		attendance: [
			{
				attendance_id: 1,
				shift: "Pagi",
				jam_datang: "2026-12-15 07:00:00",
				jam_pulang: null,
				status: "Tepat Waktu",
				keterlambatan: "0",
				durasi: null,
				photo: null,
				pegawai_id: 10,
				nik: "1001",
				nama: "Siti",
				jnj_jabatan: "Perawat",
				departemen_id: "IGD",
				departemen_nama: "IGD",
				jam_masuk: "07:00:00",
				jam_pulang_standar: "14:00:00",
				checkout_status: "Belum Checkout",
				status_color: "success",
				source_table: "temporary",
			},
		],
		statistics: {
			total_attendance: 1,
			tepat_waktu: 1,
			terlambat: 0,
			belum_checkout: 1,
			sudah_checkout: 0,
			total_departments: 1,
		},
		departments: [{ dep_id: "IGD", nama: "IGD" }],
		pagination: { total: 1, limit: 50, offset: 0, hasMore: false },
		filters: { date: "2026-12-15", department: "IGD", status: "ALL", search: "Siti" },
	};

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { attendanceMonitoring: monitoringPayload } }),
		async (calls) => {
			const res = await monitoringRoute.GET(
				new Request(
					"http://localhost/api/it/attendance-monitoring?date=2026-12-15&department=IGD&status=ALL&search=Siti&limit=50&offset=0"
				)
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, { status: "success", data: monitoringPayload });
			assert.deepEqual(calls[0].body.variables, {
				filter: {
					date: "2026-12-15",
					department: "IGD",
					status: "ALL",
					search: "Siti",
					limit: 50,
					offset: 0,
				},
			});
		}
	);
});

test("reports/monthly-attendance GET proxies filters (incl worst_*) and preserves 403 'Akses ditolak'", async () => {
	await withMockedEnv(
		mockToken,
		async () => gqlErrorPayload(403, "Forbidden", "Akses ditolak", "FORBIDDEN"),
		async () => {
			const res = await monthlyReportRoute.GET(
				new Request("http://localhost/api/reports/monthly-attendance")
			);
			assert.equal(res.status, 403);
			assert.deepEqual(res.body, { error: "Akses ditolak" });
		}
	);

	const reportPayload = {
		attendance: [
			{
				ranking: 1,
				pegawai_id: 10,
				nik: "1001",
				nama: "Siti",
				jnj_jabatan: "Perawat",
				departemen_id: "IGD",
				departemen_nama: "IGD",
				total_presensi: 20,
				tepat_waktu: 20,
				terlambat: 0,
				terlambat_toleransi: 0,
				terlambat_1: 0,
				terlambat_2: 0,
				jumlah_jadwal_masuk: 22,
				tidak_presensi: 0,
				persentase_tepat_waktu: 100,
				persentase_terlambat: 0,
				persentase_kehadiran: 90.91,
				skor_kinerja: 100,
			},
		],
		summary: {
			total_pegawai: 1,
			total_presensi_bulan: 20,
			total_tepat_waktu: 20,
			total_terlambat: 0,
			total_jadwal_masuk: 22,
			total_pegawai_berjadwal: 1,
			total_pegawai_tidak_presensi: 0,
			rata_rata_skor: 100,
		},
		topPerformers: [
			{
				nama: "Siti",
				nik: "1001",
				departemen_nama: "IGD",
				tepat_waktu: 20,
				jumlah_jadwal_masuk: 22,
				skor_kinerja: 100,
			},
		],
		worstPerformers: [],
		departments: [{ dep_id: "IGD", nama: "IGD" }],
		pagination: { total: 1, limit: 50, offset: 0, hasMore: false },
		worstPagination: { total: 1, limit: 25, offset: 0, hasMore: false },
		filters: { month: "2026-11", department: "ALL", search: "" },
	};

	await withMockedEnv(
		mockToken,
		async () => jsonFetchResponse({ data: { monthlyAttendanceReport: reportPayload } }),
		async (calls) => {
			const res = await monthlyReportRoute.GET(
				new Request(
					"http://localhost/api/reports/monthly-attendance?month=2026-11&department=ALL&limit=50&offset=0&worst_limit=25&worst_offset=0"
				)
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, { status: "success", data: reportPayload });
			assert.deepEqual(calls[0].body.variables, {
				filter: {
					month: "2026-11",
					department: "ALL",
					search: "",
					limit: 50,
					offset: 0,
					worst_limit: 25,
					worst_offset: 0,
				},
			});
		}
	);
});

test("it/deteksi-cuti GET & POST map deteksiCuti/bypassCuti, do not export mapping helpers, and preserve error shape", async () => {
	assert.equal(deteksiCutiRoute.mapCutiToKondisi, undefined);
	assert.equal(deteksiCutiRoute.mapIzinToKondisi, undefined);

	await withMockedEnv(
		mockToken,
		async () =>
			gqlErrorPayload(
				403,
				"Forbidden",
				"Akses ditolak. Hanya untuk departemen IT/SDM/SPI.",
				"FORBIDDEN"
			),
		async () => {
			const res = await deteksiCutiRoute.GET(
				new Request("http://localhost/api/it/deteksi-cuti")
			);
			assert.equal(res.status, 403);
			assert.deepEqual(res.body, {
				success: false,
				error: "Akses ditolak. Hanya untuk departemen IT/SDM/SPI.",
			});
		}
	);

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					deteksiCuti: {
						summary: { total_cuti_shift: 1, approved_100: 0, perlu_bypass: 1 },
						items: [
							{
								pegawai_id: 10,
								pegawai_nama: "Siti",
								nik: "1001",
								departemen: "IGD",
								departemen_nama: "IGD",
								no_pengajuan: "PC20261215001",
								urgensi: "Tahunan",
								nilai_kondisi: "cuti_tahunan",
								tanggal: "2026-12-15",
								shift: "P",
								status_bypass: "belum_dibuat",
								penilaian_id: null,
								penilaian_status: null,
								skor_total: null,
								sumber_absensi: null,
								ref_cuti_no: "PC20261215001",
								ref_izin_no: null,
								jenis_dispensasi: "cuti",
							},
						],
					},
				},
			}),
		async (calls) => {
			const res = await deteksiCutiRoute.GET(
				new Request(
					"http://localhost/api/it/deteksi-cuti?tanggal_awal=2026-12-01&tanggal_akhir=2026-12-31&departemen=IGD&status_filter=perlu_bypass&tipe_dispensasi=cuti&search=Siti"
				)
			);
			assert.equal(res.status, 200);
			assert.equal(res.body.success, true);
			assert.deepEqual(res.body.summary, {
				total_cuti_shift: 1,
				approved_100: 0,
				perlu_bypass: 1,
			});
			assert.equal(res.body.data.length, 1);
			assert.deepEqual(calls[0].body.variables, {
				filter: {
					tanggalAwal: "2026-12-01",
					tanggalAkhir: "2026-12-31",
					departemen: "IGD",
					statusFilter: "perlu_bypass",
					tipeDispensasi: "CUTI",
					searchTerm: "Siti",
				},
			});
		}
	);

	await withMockedEnv(mockToken, async () => jsonFetchResponse({}), async (calls) => {
		const res = await deteksiCutiRoute.POST(
			makeJsonReq("http://localhost/api/it/deteksi-cuti", "POST", { items: [] })
		);
		assert.equal(res.status, 400);
		assert.deepEqual(res.body, { success: false, error: "Data items tidak boleh kosong" });
		assert.equal(calls.length, 0);
	});

	await withMockedEnv(mockToken, async () => jsonFetchResponse({}), async (calls) => {
		const tooManyItems = Array.from({ length: 501 }, (_, idx) => ({
			pegawai_id: idx + 1,
			tanggal: "2026-12-15",
		}));
		const res = await deteksiCutiRoute.POST(
			makeJsonReq("http://localhost/api/it/deteksi-cuti", "POST", { items: tooManyItems })
		);
		assert.equal(res.status, 400);
		assert.deepEqual(res.body, { success: false, error: "Jumlah item maksimal 500" });
		assert.equal(calls.length, 0);
	});

	await withMockedEnv(
		mockToken,
		async () =>
			jsonFetchResponse({
				data: {
					bypassCuti: {
						success: true,
						message: "Bypass penilaian berhasil untuk 1 jadwal cuti / izin",
						processedCount: 1,
					},
				},
			}),
		async (calls) => {
			const res = await deteksiCutiRoute.POST(
				makeJsonReq("http://localhost/api/it/deteksi-cuti", "POST", {
					items: [
						{
							pegawai_id: "10",
							tanggal: "2026-12-15",
							no_pengajuan: "PC20261215001",
							urgensi: "Tahunan",
							shift: "P",
							jenis_dispensasi: "cuti",
						},
						{ tanggal: "2026-12-16" },
					],
				})
			);
			assert.equal(res.status, 200);
			assert.deepEqual(res.body, {
				success: true,
				message: "Bypass penilaian berhasil untuk 1 jadwal cuti / izin",
				processed_count: 1,
			});
			assert.deepEqual(calls[0].body.variables, {
				input: {
					items: [
						{
							pegawai_id: 10,
							tanggal: "2026-12-15",
							no_pengajuan: "PC20261215001",
							urgensi: "Tahunan",
							shift: "P",
							jenis_dispensasi: "cuti",
						},
					],
				},
			});
		}
	);
});
