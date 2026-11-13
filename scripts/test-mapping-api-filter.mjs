import assert from "node:assert/strict";
import mysql from "mysql2/promise";

// Load environment variables if available
if (typeof process.loadEnvFile === "function") {
	try {
		process.loadEnvFile(".env");
	} catch {
		// Ignore if .env not found
	}
}

// 1. Test Parameter Resolution Logic
function resolveFilterKontrak(filterKontrakParam, hanya2018Param) {
	if (filterKontrakParam) {
		return filterKontrakParam;
	}
	if (hanya2018Param === "false") {
		return "all";
	}
	return "gte_2018";
}

function buildWhereClause(filterKontrak) {
	let whereClause = "WHERE p.stts_kerja NOT IN ('POL', 'PNS') AND p.stts_aktif = 'AKTIF'";
	if (filterKontrak === "lt_2018") {
		whereClause += " AND (YEAR(p.mulai_kontrak) < 2018 AND p.mulai_kontrak IS NOT NULL)";
	} else if (filterKontrak === "gte_2018") {
		whereClause += " AND (YEAR(p.mulai_kontrak) >= 2018 OR p.mulai_kontrak IS NULL)";
	}
	return whereClause;
}

console.log("=== Testing Parameter Fallback Logic ===");
assert.equal(resolveFilterKontrak(null, null), "gte_2018", "default must be gte_2018");
assert.equal(resolveFilterKontrak(null, "true"), "gte_2018", "hanya_2018=true fallback");
assert.equal(resolveFilterKontrak(null, "false"), "all", "hanya_2018=false fallback");
assert.equal(resolveFilterKontrak("all", "true"), "all", "explicit filter_kontrak=all overrides hanya_2018");
assert.equal(resolveFilterKontrak("lt_2018", null), "lt_2018", "explicit filter_kontrak=lt_2018");
assert.equal(resolveFilterKontrak("gte_2018", "false"), "gte_2018", "explicit filter_kontrak=gte_2018 overrides hanya_2018");
console.log("✓ Parameter fallback unit tests passed.");

// 2. Test Live Database Queries
async function runDbTests() {
	console.log("\n=== Testing Live DB Queries for filter_kontrak ===");

	const connection = await mysql.createConnection({
		host: process.env.DB_HOST,
		port: process.env.DB_PORT,
		user: process.env.DB_USER,
		password: process.env.DB_PASSWORD || "",
		database: process.env.DB_NAME,
		connectTimeout: 10000,
	});

	try {
		await connection.ping();
		console.log("✓ DB connection established successfully.");

		const baseSelect = `
			SELECT 
				COUNT(*) as total,
				SUM(CASE WHEN YEAR(p.mulai_kontrak) < 2018 AND p.mulai_kontrak IS NOT NULL THEN 1 ELSE 0 END) as cnt_lt_2018,
				SUM(CASE WHEN YEAR(p.mulai_kontrak) >= 2018 OR p.mulai_kontrak IS NULL THEN 1 ELSE 0 END) as cnt_gte_2018
			FROM pegawai p
		`;

		// Query ALL
		const [resAll] = await connection.execute(`${baseSelect} ${buildWhereClause("all")}`);
		const allTotal = Number(resAll[0].total);
		const ltExpected = Number(resAll[0].cnt_lt_2018);
		const gteExpected = Number(resAll[0].cnt_gte_2018);

		console.log(`Summary in DB: total active non-PNS/POL = ${allTotal} (lt_2018: ${ltExpected}, gte_2018: ${gteExpected})`);

		// Query gte_2018
		const [resGte] = await connection.execute(`${baseSelect} ${buildWhereClause("gte_2018")}`);
		const gteTotal = Number(resGte[0].total);
		assert.equal(gteTotal, gteExpected, "gte_2018 count matches expected");
		assert.equal(Number(resGte[0].cnt_lt_2018), 0, "gte_2018 must contain 0 lt_2018 rows");

		// Query lt_2018
		const [resLt] = await connection.execute(`${baseSelect} ${buildWhereClause("lt_2018")}`);
		const ltTotal = Number(resLt[0].total);
		assert.equal(ltTotal, ltExpected, "lt_2018 count matches expected");
		assert.equal(Number(resLt[0].cnt_gte_2018), 0, "lt_2018 must contain 0 gte_2018 rows");

		// Partition integrity check: allTotal = gteTotal + ltTotal
		assert.equal(allTotal, gteTotal + ltTotal, "Sum of gte_2018 and lt_2018 must strictly equal all");

		console.log("✓ All DB filter queries verified successfully!");
		console.log(`  - all: ${allTotal}`);
		console.log(`  - gte_2018: ${gteTotal}`);
		console.log(`  - lt_2018: ${ltTotal}`);
	} finally {
		await connection.end();
	}
}

runDbTests().catch((err) => {
	console.error("Test failed:", err);
	process.exit(1);
});
