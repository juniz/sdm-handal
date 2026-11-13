import assert from "node:assert/strict";
import mysql from "mysql2/promise";

console.log("=== Test BPJS Mapping API & Schema ===");

const conn = await mysql.createConnection({
	host: process.env.DB_HOST,
	port: process.env.DB_PORT,
	user: process.env.DB_USER,
	password: process.env.DB_PASSWORD || "",
	database: process.env.DB_NAME,
});

try {
	// Step 1: DDL Verification (Simulate ensureTables)
	console.log("1. Running DDL migrations...");
	await conn.query(`
		CREATE TABLE IF NOT EXISTS gaji_pegawai_mapping (
			nik VARCHAR(20) CHARACTER SET latin1 COLLATE latin1_swedish_ci PRIMARY KEY,
			kategori_id INT NULL,
			bpjs_kesehatan DECIMAL(15,2) NOT NULL DEFAULT 0.00,
			bpjs_ketenagakerjaan DECIMAL(15,2) NOT NULL DEFAULT 0.00,
			updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
			INDEX idx_kategori_id (kategori_id)
		)
	`);

	await conn.query(`
		ALTER TABLE gaji_pegawai_mapping 
		ADD COLUMN IF NOT EXISTS bpjs_kesehatan DECIMAL(15,2) NOT NULL DEFAULT 0.00,
		ADD COLUMN IF NOT EXISTS bpjs_ketenagakerjaan DECIMAL(15,2) NOT NULL DEFAULT 0.00,
		MODIFY COLUMN kategori_id INT NULL
	`);

	const [columns] = await conn.query("DESCRIBE gaji_pegawai_mapping");
	const colMap = new Map(columns.map((c) => [c.Field, c]));

	assert(colMap.has("bpjs_kesehatan"), "Column bpjs_kesehatan must exist");
	assert(colMap.has("bpjs_ketenagakerjaan"), "Column bpjs_ketenagakerjaan must exist");
	assert.equal(colMap.get("kategori_id").Null, "YES", "kategori_id should allow NULL");
	console.log("   [PASS] Columns exist and schema valid");

	// Step 2: Test single set_bpjs upsert logic
	console.log("2. Testing set_bpjs upsert logic...");
	const testNik = "__test_nik_bpjs__";
	await conn.query("DELETE FROM gaji_pegawai_mapping WHERE nik = ?", [testNik]);

	// Upsert on non-existent row
	await conn.query(
		`
		INSERT INTO gaji_pegawai_mapping (nik, kategori_id, bpjs_kesehatan, bpjs_ketenagakerjaan)
		VALUES (?, NULL, ?, ?)
		ON DUPLICATE KEY UPDATE 
			bpjs_kesehatan = VALUES(bpjs_kesehatan),
			bpjs_ketenagakerjaan = VALUES(bpjs_ketenagakerjaan)
	`,
		[testNik, 150000.5, 200000.75]
	);

	let [rows] = await conn.query("SELECT * FROM gaji_pegawai_mapping WHERE nik = ?", [testNik]);
	assert.equal(rows.length, 1);
	assert.equal(Number(rows[0].bpjs_kesehatan), 150000.5);
	assert.equal(Number(rows[0].bpjs_ketenagakerjaan), 200000.75);
	assert.equal(rows[0].kategori_id, null);

	// Now set category on that row
	await conn.query(
		`
		INSERT INTO gaji_pegawai_mapping (nik, kategori_id) 
		VALUES (?, 1) 
		ON DUPLICATE KEY UPDATE kategori_id = 1
	`,
		[testNik]
	);

	// Update BPJS again without overwriting category
	await conn.query(
		`
		INSERT INTO gaji_pegawai_mapping (nik, kategori_id, bpjs_kesehatan, bpjs_ketenagakerjaan)
		VALUES (?, NULL, ?, ?)
		ON DUPLICATE KEY UPDATE 
			bpjs_kesehatan = VALUES(bpjs_kesehatan),
			bpjs_ketenagakerjaan = VALUES(bpjs_ketenagakerjaan)
	`,
		[testNik, 160000, 210000]
	);

	[rows] = await conn.query("SELECT * FROM gaji_pegawai_mapping WHERE nik = ?", [testNik]);
	assert.equal(Number(rows[0].bpjs_kesehatan), 160000);
	assert.equal(Number(rows[0].bpjs_ketenagakerjaan), 210000);
	assert.equal(rows[0].kategori_id, 1, "kategori_id must be preserved on duplicate key update");
	console.log("   [PASS] Single upsert preserves kategori_id when present");

	// Step 3: Test bulk upsert logic
	console.log("3. Testing set_bpjs_bulk upsert logic...");
	const bulkNiks = ["__test_bulk_1__", "__test_bulk_2__"];
	await conn.query("DELETE FROM gaji_pegawai_mapping WHERE nik IN (?, ?)", bulkNiks);

	const valKes = 125000;
	const valTk = 175000;
	for (const nik of bulkNiks) {
		await conn.query(
			`
			INSERT INTO gaji_pegawai_mapping (nik, kategori_id, bpjs_kesehatan, bpjs_ketenagakerjaan)
			VALUES (?, NULL, ?, ?)
			ON DUPLICATE KEY UPDATE 
				bpjs_kesehatan = VALUES(bpjs_kesehatan),
				bpjs_ketenagakerjaan = VALUES(bpjs_ketenagakerjaan)
		`,
			[nik, valKes, valTk]
		);
	}

	const [resBulk] = await conn.query(
		"SELECT * FROM gaji_pegawai_mapping WHERE nik IN (?, ?) ORDER BY nik ASC",
		bulkNiks
	);
	assert.equal(resBulk.length, 2);
	assert.equal(Number(resBulk[0].bpjs_kesehatan), 125000);
	assert.equal(Number(resBulk[1].bpjs_ketenagakerjaan), 175000);
	console.log("   [PASS] Bulk upsert successfully updated all targets");

	// Step 4: Test GET query projection
	console.log("4. Testing GET query COALESCE projection...");
	const [getQueryRes] = await conn.query(`
		SELECT 
			p.nik,
			p.nama,
			COALESCE(gpm.bpjs_kesehatan, 0) as bpjs_kesehatan,
			COALESCE(gpm.bpjs_ketenagakerjaan, 0) as bpjs_ketenagakerjaan
		FROM pegawai p
		LEFT JOIN gaji_pegawai_mapping gpm ON p.nik = gpm.nik
		LIMIT 5
	`);
	assert(Array.isArray(getQueryRes));
	assert(getQueryRes.length > 0);
	assert("bpjs_kesehatan" in getQueryRes[0]);
	assert("bpjs_ketenagakerjaan" in getQueryRes[0]);
	console.log("   [PASS] GET query projection returned expected fields");

	// Clean up test data
	await conn.query("DELETE FROM gaji_pegawai_mapping WHERE nik IN (?, ?, ?)", [
		testNik,
		...bulkNiks,
	]);
	console.log("   [PASS] Test data cleaned up");

	console.log("\n=== ALL TESTS PASSED SUCCESSFULLY ===");
} catch (err) {
	console.error("Test failed:", err);
	process.exit(1);
} finally {
	await conn.end();
}
