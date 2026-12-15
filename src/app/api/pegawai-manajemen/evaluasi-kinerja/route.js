import { createMasterKinerjaHandlers } from "@/lib/pegawai-proxy";

const handlers = createMasterKinerjaHandlers({
	context: "evaluasi kinerja",
	label: "evaluasi",
	missingCreateMessage: "Kode dan Nama Evaluasi wajib diisi",
	missingPkMessage: "Kode Evaluasi wajib diisi",
	snakePk: "kode_evaluasi",
	snakeName: "nama_evaluasi",
	gqlPk: "kodeEvaluasi",
	gqlName: "namaEvaluasi",
	listField: "evaluasiKinerjaList",
	createField: "createEvaluasiKinerja",
	updateField: "updateEvaluasiKinerja",
	deleteField: "deleteEvaluasiKinerja",
	createInput: "CreateEvaluasiKinerjaInput",
	updateInput: "UpdateEvaluasiKinerjaInput",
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
