import { createPegawaiKinerjaHandlers } from "@/lib/pegawai-proxy";

const handlers = createPegawaiKinerjaHandlers({
	context: "pencapaian kinerja pegawai",
	labelTitle: "Pencapaian pegawai",
	missingCreateMessage:
		"Semua field (Pegawai, Pencapaian, Tahun, Bulan) wajib diisi",
	snakeCode: "kode_pencapaian",
	snakeMasterName: "nama_pencapaian",
	gqlCode: "kodePencapaian",
	gqlMasterName: "namaPencapaian",
	listField: "pencapaianKinerjaPegawaiList",
	createField: "createPencapaianKinerjaPegawai",
	updateField: "updatePencapaianKinerjaPegawai",
	deleteField: "deletePencapaianKinerjaPegawai",
	createInput: "CreatePencapaianKinerjaPegawaiInput",
	updateInput: "UpdatePencapaianKinerjaPegawaiInput",
	deleteInput: "DeletePencapaianKinerjaPegawaiInput",
	limitDefault: 20,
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
