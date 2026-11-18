import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { rawQuery } from "@/lib/db-helper";

const DEFAULT_SETTINGS = {
	karumkit_nama: "drg. WAHYU ARI PRANANTO, M.A.R.S.",
	karumkit_pangkat: "AJUN KOMISARIS BESAR POLISI",
	karumkit_nip: "NRP 76030927",
	bendahara_nama: "SUNARTI, S. Kep., Ns",
	bendahara_pangkat: "PENDA",
	bendahara_nip: "NIP 197801202014122001",
};

// Pastikan tabel tunjangan radiologi tersedia sebelum query
async function ensureTable() {
	await rawQuery(`
		CREATE TABLE IF NOT EXISTS gaji_tunjangan_radiologi (
			nik VARCHAR(20) CHARACTER SET latin1 COLLATE latin1_swedish_ci PRIMARY KEY,
			tunjangan DECIMAL(15,2) NOT NULL DEFAULT 0.00,
			updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
		)
	`);
}

/**
 * @route GET /api/gaji-pegawai/tunjangan-radiologi
 * @description Ambil daftar pegawai aktif unit Radiologi beserta tunjangan khusus dan setting penandatangan
 */
export async function GET() {
	try {
		const user = await getUser();
		if (!user) {
			return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
		}

		await ensureTable();

		const rows = await rawQuery(`
			SELECT 
				p.id,
				p.nik,
				p.nama,
				p.jbtn as jabatan,
				p.bidang,
				p.departemen,
				d.nama as nama_departemen,
				p.mulai_kontrak,
				COALESCE(gtr.tunjangan, 0) as tunjangan
			FROM pegawai p
			LEFT JOIN departemen d ON p.departemen = d.dep_id
			LEFT JOIN gaji_tunjangan_radiologi gtr ON p.nik = gtr.nik
			WHERE p.departemen = 'RAD'
				AND p.stts_aktif = 'AKTIF'
				AND p.stts_kerja NOT IN ('POL', 'PNS')
			ORDER BY p.nama ASC
		`);

		const settingsRows = await rawQuery(
			`SELECT * FROM penggajian_settings ORDER BY id ASC LIMIT 1`
		);
		const settings = settingsRows.length > 0 ? settingsRows[0] : DEFAULT_SETTINGS;

		return NextResponse.json({
			status: "success",
			data: rows,
			settings,
		});
	} catch (error) {
		console.error("[API] Error fetching tunjangan radiologi:", error);
		return NextResponse.json(
			{ status: "error", message: "Gagal mengambil data tunjangan radiologi" },
			{ status: 500 }
		);
	}
}

/**
 * @route POST /api/gaji-pegawai/tunjangan-radiologi
 * @description Simpan atau perbarui nominal tunjangan khusus radiologi per NIK
 */
export async function POST(request) {
	try {
		const user = await getUser();
		if (!user) {
			return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
		}

		const body = await request.json();
		const nik = body?.nik?.toString().trim();
		const tunjanganVal = Number(body?.tunjangan);

		if (!nik) {
			return NextResponse.json(
				{ status: "error", message: "NIK wajib diisi" },
				{ status: 400 }
			);
		}

		if (!Number.isFinite(tunjanganVal) || tunjanganVal < 0) {
			return NextResponse.json(
				{ status: "error", message: "Nominal tunjangan tidak valid" },
				{ status: 400 }
			);
		}

		await ensureTable();

		await rawQuery(
			`
			INSERT INTO gaji_tunjangan_radiologi (nik, tunjangan)
			VALUES (?, ?)
			ON DUPLICATE KEY UPDATE
				tunjangan = VALUES(tunjangan)
			`,
			[nik, tunjanganVal]
		);

		return NextResponse.json({
			status: "success",
			message: "Tunjangan khusus radiologi berhasil disimpan",
		});
	} catch (error) {
		console.error("[API] Error saving tunjangan radiologi:", error);
		return NextResponse.json(
			{ status: "error", message: "Gagal menyimpan tunjangan radiologi" },
			{ status: 500 }
		);
	}
}
