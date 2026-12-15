import { NextResponse } from "next/server";
import { gqlErrorResponse, gqlServer, requireAuthToken } from "@/lib/gql-server";

export function toInt(val) {
	if (val === undefined || val === null || val === "") return undefined;
	const n = Number.parseInt(val, 10);
	return Number.isNaN(n) ? undefined : n;
}

export function toFloat(val) {
	if (val === undefined || val === null || val === "") return undefined;
	const n = Number.parseFloat(val);
	return Number.isNaN(n) ? undefined : n;
}

export async function parseJsonBody(request) {
	try {
		return await request.json();
	} catch {
		return null;
	}
}

export function handleRouteError(error, context, fallbackMessage, options) {
	if (![400, 401, 403, 404, 409].includes(error?.status)) {
		console.error(`${context}:`, error?.status || 500);
	}
	return gqlErrorResponse(error, fallbackMessage, options);
}

export const PEGAWAI_BASE_GQL_FIELDS = `
	id nik nama jk jbtn jnjJabatan kodeKelompok kodeResiko kodeEmergency
	departemen bidang sttsWp sttsKerja npwp pendidikan gapok tmpLahir tglLahir
	alamat kota mulaiKerja msKerja indexins bpd rekening sttsAktif wajibmasuk
	pengurang indek mulaiKontrak cutiDiambil dankes photo noKtp
	namaDepartemen totalIndexRemunerasi
`;

export function mapPegawaiBase(item) {
	return {
		id: item.id,
		nik: item.nik,
		nama: item.nama,
		jk: item.jk,
		jbtn: item.jbtn,
		jnj_jabatan: item.jnjJabatan,
		kode_kelompok: item.kodeKelompok,
		kode_resiko: item.kodeResiko,
		kode_emergency: item.kodeEmergency,
		departemen: item.departemen,
		bidang: item.bidang,
		stts_wp: item.sttsWp,
		stts_kerja: item.sttsKerja,
		npwp: item.npwp,
		pendidikan: item.pendidikan,
		gapok: item.gapok,
		tmp_lahir: item.tmpLahir,
		tgl_lahir: item.tglLahir,
		alamat: item.alamat,
		kota: item.kota,
		mulai_kerja: item.mulaiKerja,
		ms_kerja: item.msKerja,
		indexins: item.indexins,
		bpd: item.bpd,
		rekening: item.rekening,
		stts_aktif: item.sttsAktif,
		wajibmasuk: item.wajibmasuk,
		pengurang: item.pengurang,
		indek: item.indek,
		mulai_kontrak: item.mulaiKontrak,
		cuti_diambil: item.cutiDiambil,
		dankes: item.dankes,
		photo: item.photo,
		no_ktp: item.noKtp,
		nama_departemen: item.namaDepartemen,
		total_index_remunerasi: item.totalIndexRemunerasi,
	};
}

export function invalidPayloadResponse() {
	return NextResponse.json(
		{ message: "Payload tidak valid" },
		{ status: 400 }
	);
}

export function createSimpleIndexHandlers(cfg) {
	const listQuery = `
		query {
			${cfg.listField} {
				${cfg.gqlPk}
				${cfg.gqlName}
				indek
			}
		}
	`;
	const createMutation = `
		mutation Create($input: ${cfg.createInput}!) {
			${cfg.createField}(input: $input)
		}
	`;
	const updateMutation = `
		mutation Update($input: ${cfg.updateInput}!) {
			${cfg.updateField}(input: $input)
		}
	`;
	const deleteMutation = `
		mutation Delete($kode: String!) {
			${cfg.deleteField}(${cfg.gqlPk}: $kode)
		}
	`;

	return {
		async GET() {
			try {
				const data = await gqlServer(listQuery);
				const rows = (data?.[cfg.listField] || []).map((row) => ({
					[cfg.snakePk]: row[cfg.gqlPk],
					[cfg.snakeName]: row[cfg.gqlName],
					indek: row.indek,
				}));
				return NextResponse.json({ status: "success", data: rows });
			} catch (error) {
				return handleRouteError(
					error,
					`Error fetching ${cfg.table}`,
					`Terjadi kesalahan saat mengambil data ${cfg.labelLower}`
				);
			}
		},

		async POST(request) {
			try {
				await requireAuthToken();
				const body = await parseJsonBody(request);
				if (!body) return invalidPayloadResponse();

				const pk = body[cfg.snakePk];
				if (!pk) {
					return NextResponse.json(
						{ message: cfg.missingPkMessage },
						{ status: 400 }
					);
				}

				const input = { [cfg.gqlPk]: pk };
				if (body[cfg.snakeName] !== undefined) {
					input[cfg.gqlName] = body[cfg.snakeName] || null;
				}
				const indek = toInt(body.indek);
				if (indek !== undefined) input.indek = indek;

				await gqlServer(createMutation, { input });
				return NextResponse.json({
					status: "success",
					message: `${cfg.labelTitle} berhasil ditambahkan`,
				});
			} catch (error) {
				return handleRouteError(
					error,
					`Error creating ${cfg.table}`,
					`Terjadi kesalahan saat menambah ${cfg.labelLower}`
				);
			}
		},

		async PUT(request) {
			try {
				await requireAuthToken();
				const body = await parseJsonBody(request);
				if (!body) return invalidPayloadResponse();

				const pk = body[cfg.snakePk];
				if (!pk) {
					return NextResponse.json(
						{ message: cfg.missingPkMessage },
						{ status: 400 }
					);
				}

				const input = { [cfg.gqlPk]: pk };
				let hasUpdate = false;
				if (body[cfg.snakeName] !== undefined) {
					input[cfg.gqlName] = body[cfg.snakeName];
					hasUpdate = true;
				}
				const indek = toInt(body.indek);
				if (indek !== undefined) {
					input.indek = indek;
					hasUpdate = true;
				}
				if (!hasUpdate) {
					return NextResponse.json(
						{ message: "Tidak ada data yang diupdate" },
						{ status: 400 }
					);
				}

				await gqlServer(updateMutation, { input });
				return NextResponse.json({
					status: "success",
					message: `${cfg.labelTitle} berhasil diupdate`,
				});
			} catch (error) {
				return handleRouteError(
					error,
					`Error updating ${cfg.table}`,
					`Terjadi kesalahan saat mengupdate ${cfg.labelLower}`
				);
			}
		},

		async DELETE(request) {
			try {
				await requireAuthToken();
				const { searchParams } = new URL(request.url);
				const pk = searchParams.get(cfg.snakePk);
				if (!pk) {
					return NextResponse.json(
						{ message: cfg.missingPkMessage },
						{ status: 400 }
					);
				}

				await gqlServer(deleteMutation, { kode: pk });
				return NextResponse.json({
					status: "success",
					message: `${cfg.labelTitle} berhasil dihapus`,
				});
			} catch (error) {
				return handleRouteError(
					error,
					`Error deleting ${cfg.table}`,
					`Terjadi kesalahan saat menghapus ${cfg.labelLower}`
				);
			}
		},
	};
}

export function createMasterKinerjaHandlers(cfg) {
	const listQuery = `
		query {
			${cfg.listField} {
				${cfg.gqlPk}
				${cfg.gqlName}
				indek
			}
		}
	`;
	const createMutation = `
		mutation Create($input: ${cfg.createInput}!) {
			${cfg.createField}(input: $input)
		}
	`;
	const updateMutation = `
		mutation Update($input: ${cfg.updateInput}!) {
			${cfg.updateField}(input: $input)
		}
	`;
	const deleteMutation = `
		mutation Delete($kode: String!) {
			${cfg.deleteField}(${cfg.gqlPk}: $kode)
		}
	`;

	return {
		async GET() {
			try {
				const data = await gqlServer(listQuery);
				const rows = (data?.[cfg.listField] || []).map((row) => ({
					[cfg.snakePk]: row[cfg.gqlPk],
					[cfg.snakeName]: row[cfg.gqlName],
					indek: row.indek,
				}));
				return NextResponse.json({ status: "success", data: rows });
			} catch (error) {
				return handleRouteError(
					error,
					`Error fetching ${cfg.context}`,
					"Terjadi kesalahan saat mengambil data"
				);
			}
		},

		async POST(request) {
			try {
				await requireAuthToken();
				const body = await parseJsonBody(request);
				if (!body) return invalidPayloadResponse();

				const pk = body[cfg.snakePk];
				const nama = body[cfg.snakeName];
				if (!pk || !nama) {
					return NextResponse.json(
						{ message: cfg.missingCreateMessage },
						{ status: 400 }
					);
				}

				const input = { [cfg.gqlPk]: pk, [cfg.gqlName]: nama };
				const indek = toInt(body.indek);
				if (indek !== undefined) input.indek = indek;

				await gqlServer(createMutation, { input });
				return NextResponse.json({
					status: "success",
					message: `Data ${cfg.label} berhasil ditambahkan`,
				});
			} catch (error) {
				return handleRouteError(
					error,
					`Error creating ${cfg.context}`,
					"Terjadi kesalahan saat menyimpan data"
				);
			}
		},

		async PUT(request) {
			try {
				await requireAuthToken();
				const body = await parseJsonBody(request);
				if (!body) return invalidPayloadResponse();

				const pk = body[cfg.snakePk];
				if (!pk) {
					return NextResponse.json(
						{ message: cfg.missingPkMessage },
						{ status: 400 }
					);
				}

				const input = { [cfg.gqlPk]: pk };
				let hasUpdate = false;
				if (body[cfg.snakeName] !== undefined) {
					input[cfg.gqlName] = body[cfg.snakeName];
					hasUpdate = true;
				}
				const indek = toInt(body.indek);
				if (indek !== undefined) {
					input.indek = indek;
					hasUpdate = true;
				}
				if (!hasUpdate) {
					return NextResponse.json(
						{ message: "Tidak ada data yang diupdate" },
						{ status: 400 }
					);
				}

				await gqlServer(updateMutation, { input });
				return NextResponse.json({
					status: "success",
					message: `Data ${cfg.label} berhasil diperbarui`,
				});
			} catch (error) {
				return handleRouteError(
					error,
					`Error updating ${cfg.context}`,
					"Terjadi kesalahan saat memperbarui data"
				);
			}
		},

		async DELETE(request) {
			try {
				await requireAuthToken();
				const { searchParams } = new URL(request.url);
				const pk = searchParams.get(cfg.snakePk);
				if (!pk) {
					return NextResponse.json(
						{ message: cfg.missingPkMessage },
						{ status: 400 }
					);
				}

				await gqlServer(deleteMutation, { kode: pk });
				return NextResponse.json({
					status: "success",
					message: `Data ${cfg.label} berhasil dihapus`,
				});
			} catch (error) {
				return handleRouteError(
					error,
					`Error deleting ${cfg.context}`,
					"Terjadi kesalahan saat menghapus data"
				);
			}
		},
	};
}

export function createPegawaiKinerjaHandlers(cfg) {
	const listQuery = `
		query List($filter: KinerjaPegawaiFilterInput, $page: Int, $limit: Int) {
			${cfg.listField}(filter: $filter, page: $page, limit: $limit) {
				id
				${cfg.gqlCode}
				tahun
				bulan
				keterangan
				namaPegawai
				nik
				${cfg.gqlMasterName}
				indek
			}
		}
	`;
	const createMutation = `
		mutation Create($input: ${cfg.createInput}!) {
			${cfg.createField}(input: $input)
		}
	`;
	const updateMutation = `
		mutation Update($input: ${cfg.updateInput}!) {
			${cfg.updateField}(input: $input)
		}
	`;
	const deleteMutation = `
		mutation Delete($input: ${cfg.deleteInput}!) {
			${cfg.deleteField}(input: $input)
		}
	`;

	return {
		async GET(request) {
			try {
				await requireAuthToken();
				const { searchParams } = new URL(request.url);
				const rawId = searchParams.get("id");
				const rawTahun = searchParams.get("tahun");
				const rawBulan = searchParams.get("bulan");
				const rawPage = searchParams.get("page");
				const rawLimit = searchParams.get("limit");

				const id = rawId ? toInt(rawId) : undefined;
				const tahun = rawTahun ? toInt(rawTahun) : undefined;
				const bulan = rawBulan ? toInt(rawBulan) : undefined;
				const page = rawPage ? toInt(rawPage) : 1;
				const limit = rawLimit ? toInt(rawLimit) : cfg.limitDefault;

				if (
					(rawId && id === undefined) ||
					(rawTahun && tahun === undefined) ||
					(rawBulan && bulan === undefined) ||
					page === undefined ||
					(rawLimit && limit === undefined)
				) {
					return NextResponse.json(
						{ message: "Parameter filter atau paginasi tidak valid" },
						{ status: 400 }
					);
				}

				const filter = {};
				if (id !== undefined) filter.id = id;
				if (tahun !== undefined) filter.tahun = tahun;
				if (bulan !== undefined) filter.bulan = bulan;

				const data = await gqlServer(listQuery, {
					filter: Object.keys(filter).length > 0 ? filter : undefined,
					page,
					...(limit !== undefined ? { limit } : {}),
				});

				const rows = (data?.[cfg.listField] || []).map((row) => ({
					id: row.id,
					[cfg.snakeCode]: row[cfg.gqlCode],
					tahun: row.tahun,
					bulan: row.bulan,
					keterangan: row.keterangan,
					nama_pegawai: row.namaPegawai,
					nik: row.nik,
					[cfg.snakeMasterName]: row[cfg.gqlMasterName],
					indek: row.indek,
				}));

				return NextResponse.json({ status: "success", data: rows });
			} catch (error) {
				return handleRouteError(
					error,
					`Error fetching ${cfg.context}`,
					"Terjadi kesalahan saat mengambil data"
				);
			}
		},

		async POST(request) {
			try {
				await requireAuthToken();
				const body = await parseJsonBody(request);
				if (!body) return invalidPayloadResponse();

				const id = toInt(body.id);
				const kode = body[cfg.snakeCode];
				const tahun = toInt(body.tahun);
				const bulan = toInt(body.bulan);

				if (!id || !kode || !tahun || !bulan) {
					return NextResponse.json(
						{ message: cfg.missingCreateMessage },
						{ status: 400 }
					);
				}

				await gqlServer(createMutation, {
					input: {
						id,
						[cfg.gqlCode]: kode,
						tahun,
						bulan,
						keterangan: body.keterangan ?? null,
					},
				});

				return NextResponse.json({
					status: "success",
					message: `${cfg.labelTitle} berhasil ditambahkan`,
				});
			} catch (error) {
				return handleRouteError(
					error,
					`Error creating ${cfg.context}`,
					"Terjadi kesalahan saat menyimpan data"
				);
			}
		},

		async PUT(request) {
			try {
				await requireAuthToken();
				const body = await parseJsonBody(request);
				if (!body) return invalidPayloadResponse();

				const id = toInt(body.id);
				const kode = body[cfg.snakeCode];
				const tahun = toInt(body.tahun);
				const bulan = toInt(body.bulan);

				if (!id || !kode || !tahun || !bulan) {
					return NextResponse.json(
						{ message: "Key data tidak lengkap" },
						{ status: 400 }
					);
				}

				await gqlServer(updateMutation, {
					input: {
						id,
						[cfg.gqlCode]: kode,
						tahun,
						bulan,
						keterangan: body.keterangan ?? null,
					},
				});

				return NextResponse.json({
					status: "success",
					message: `${cfg.labelTitle} berhasil diperbarui`,
				});
			} catch (error) {
				return handleRouteError(
					error,
					`Error updating ${cfg.context}`,
					"Terjadi kesalahan saat memperbarui data"
				);
			}
		},

		async DELETE(request) {
			try {
				await requireAuthToken();
				const { searchParams } = new URL(request.url);
				const id = toInt(searchParams.get("id"));
				const kode = searchParams.get(cfg.snakeCode);
				const tahun = toInt(searchParams.get("tahun"));
				const bulan = toInt(searchParams.get("bulan"));

				if (!id || !kode || !tahun || !bulan) {
					return NextResponse.json(
						{ message: "Key data tidak lengkap" },
						{ status: 400 }
					);
				}

				await gqlServer(deleteMutation, {
					input: {
						id,
						[cfg.gqlCode]: kode,
						tahun,
						bulan,
					},
				});

				return NextResponse.json({
					status: "success",
					message: `${cfg.labelTitle} berhasil dihapus`,
				});
			} catch (error) {
				return handleRouteError(
					error,
					`Error deleting ${cfg.context}`,
					"Terjadi kesalahan saat menghapus data"
				);
			}
		},
	};
}

