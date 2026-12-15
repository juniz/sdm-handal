import { createSimpleIndexHandlers } from "@/lib/pegawai-proxy";

const handlers = createSimpleIndexHandlers({
	table: "kelompok_jabatan",
	labelTitle: "Kelompok jabatan",
	labelLower: "kelompok jabatan",
	missingPkMessage: "Kode kelompok harus diisi",
	snakePk: "kode_kelompok",
	snakeName: "nama_kelompok",
	gqlPk: "kodeKelompok",
	gqlName: "namaKelompok",
	listField: "kelompokJabatanList",
	createField: "createKelompokJabatan",
	updateField: "updateKelompokJabatan",
	deleteField: "deleteKelompokJabatan",
	createInput: "CreateKelompokJabatanInput",
	updateInput: "UpdateKelompokJabatanInput",
});

export async function GET(request) {
	return handlers.GET(request);
}
export async function POST(request) {
	return handlers.POST(request);
}
export async function PUT(request) {
	return handlers.PUT(request);
}
export async function DELETE(request) {
	return handlers.DELETE(request);
}
