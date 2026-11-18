-- Tabel Tunjangan Khusus Pegawai Unit Radiologi
CREATE TABLE IF NOT EXISTS gaji_tunjangan_radiologi (
    nik VARCHAR(20) CHARACTER SET latin1 COLLATE latin1_swedish_ci PRIMARY KEY,
    tunjangan DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
