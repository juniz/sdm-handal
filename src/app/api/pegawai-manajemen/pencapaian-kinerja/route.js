import { createMasterKinerjaHandlers } from "@/lib/pegawai-proxy";

const handlers = createMasterKinerjaHandlers({
	context: "pencapaian kinerja",
	label: "pencapaian",
	missingCreateMessage: "Kode dan Nama Pencapaian wajib diisi",
	missingPkMessage: "Kode Pencapaian wajib diisi",
	snakePk: "kode_pencapaian",
	snakeName: "nama_pencapaian",
	gqlPk: "kodePencapaian",
	gqlName: "namaPencapaian",
	listField: "pencapaianKinerjaList",
	createField: "createPencapaianKinerja",
	updateField: "updatePencapaianKinerja",
	deleteField: "deletePencapaianKinerja",
	createInput: "CreatePencapaianKinerjaInput",
	updateInput: "UpdatePencapaianKinerjaInput",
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
