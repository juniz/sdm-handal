import { createPegawaiKinerjaHandlers } from "@/lib/pegawai-proxy";

const handlers = createPegawaiKinerjaHandlers({
	context: "evaluasi kinerja pegawai",
	labelTitle: "Evaluasi pegawai",
	missingCreateMessage:
		"Semua field (Pegawai, Evaluasi, Tahun, Bulan) wajib diisi",
	snakeCode: "kode_evaluasi",
	snakeMasterName: "nama_evaluasi",
	gqlCode: "kodeEvaluasi",
	gqlMasterName: "namaEvaluasi",
	listField: "evaluasiKinerjaPegawaiList",
	createField: "createEvaluasiKinerjaPegawai",
	updateField: "updateEvaluasiKinerjaPegawai",
	deleteField: "deleteEvaluasiKinerjaPegawai",
	createInput: "CreateEvaluasiKinerjaPegawaiInput",
	updateInput: "UpdateEvaluasiKinerjaPegawaiInput",
	deleteInput: "DeleteEvaluasiKinerjaPegawaiInput",
	limitDefault: undefined,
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
