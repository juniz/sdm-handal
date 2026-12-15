import { NextResponse } from "next/server";
import { gqlErrorResponse, gqlServer } from "@/lib/gql-server";

const SDM_CURRENT_USER_QUERY = `
	query SdmCurrentUser {
		sdmCurrentUser {
			id
			username
			nama
			departemen
			tmp_lahir
			tgl_lahir
			alamat
			photo
			jabatan
			departemen_name
		}
	}
`;

export async function GET() {
	try {
		const gqlData = await gqlServer(SDM_CURRENT_USER_QUERY);
		const user = gqlData?.sdmCurrentUser;
		if (!user) {
			return NextResponse.json(
				{ error: "Internal server error" },
				{ status: 500 }
			);
		}

		const baseUrl = process.env.NEXT_PUBLIC_BASE_IMAGE_URL || "";
		const photo = user.photo ? `${baseUrl}${user.photo}` : user.photo;

		return NextResponse.json({
			user: {
				...user,
				photo,
			},
		});
	} catch (error) {
		if (error?.status !== 401) {
			console.error("Error getting user data:", error?.status || 500);
		}
		return gqlErrorResponse(error, "Internal server error", {
			unauthorizedBody: { error: "Unauthorized" },
			fallbackBody: { error: "Internal server error" },
		});
	}
}
