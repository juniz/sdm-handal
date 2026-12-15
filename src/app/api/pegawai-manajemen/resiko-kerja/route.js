import { createSimpleIndexHandlers } from "@/lib/pegawai-proxy";

const handlers = createSimpleIndexHandlers({
	table: "resiko_kerja",
	labelTitle: "Resiko kerja",
	labelLower: "resiko kerja",
	missingPkMessage: "Kode resiko harus diisi",
	snakePk: "kode_resiko",
	snakeName: "nama_resiko",
	gqlPk: "kodeResiko",
	gqlName: "namaResiko",
	listField: "resikoKerjaList",
	createField: "createResikoKerja",
	updateField: "updateResikoKerja",
	deleteField: "deleteResikoKerja",
	createInput: "CreateResikoKerjaInput",
	updateInput: "UpdateResikoKerjaInput",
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
