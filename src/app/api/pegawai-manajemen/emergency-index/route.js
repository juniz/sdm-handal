import { createSimpleIndexHandlers } from "@/lib/pegawai-proxy";

const handlers = createSimpleIndexHandlers({
	table: "emergency_index",
	labelTitle: "Emergency index",
	labelLower: "emergency index",
	missingPkMessage: "Kode emergency harus diisi",
	snakePk: "kode_emergency",
	snakeName: "nama_emergency",
	gqlPk: "kodeEmergency",
	gqlName: "namaEmergency",
	listField: "emergencyIndexList",
	createField: "createEmergencyIndex",
	updateField: "updateEmergencyIndex",
	deleteField: "deleteEmergencyIndex",
	createInput: "CreateEmergencyIndexInput",
	updateInput: "UpdateEmergencyIndexInput",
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
