import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { setServerCookie } from "@/lib/auth";
import { getClientIp, gqlPublic } from "@/lib/gql-server";

const LOGIN_SDM_MUTATION = `
	mutation LoginSdm($input: LoginSdmInput!) {
		loginSdm(input: $input) {
			message
			token
			user {
				id
				username
				nama
				departemen
				tmp_lahir
				tgl_lahir
				alamat
				photo
			}
		}
	}
`;

export async function POST(request) {
	try {
		let body;
		try {
			body = await request.json();
		} catch {
			return NextResponse.json(
				{ message: "Format payload JSON tidak valid" },
				{ status: 400 }
			);
		}

		if (!body || typeof body !== "object" || Array.isArray(body)) {
			return NextResponse.json(
				{ message: "Permintaan tidak valid, body harus berupa objek JSON" },
				{ status: 400 }
			);
		}

		const { nip, password } = body;
		if (nip === undefined || password === undefined) {
			return NextResponse.json(
				{ message: "NIP dan password wajib diisi" },
				{ status: 400 }
			);
		}

		if (typeof nip !== "string" || typeof password !== "string") {
			return NextResponse.json(
				{ message: "Format NIP dan password harus berupa teks" },
				{ status: 400 }
			);
		}

		const rawTurnstile = body.turnstileToken ?? body.captchaToken;
		const turnstileToken =
			typeof rawTurnstile === "string" ? rawTurnstile : undefined;

		const clientIp = getClientIp(request);
		const headers = clientIp ? { "x-forwarded-for": clientIp } : undefined;

		const gqlData = await gqlPublic(
			LOGIN_SDM_MUTATION,
			{
				input: {
					nip,
					password,
					...(turnstileToken !== undefined ? { turnstileToken } : {}),
				},
			},
			{ headers, preserveAuthMessage: true }
		);

		const result = gqlData?.loginSdm;
		if (!result?.token || !result?.user) {
			throw new Error("Invalid login response");
		}

		const cookieStore = await cookies();
		setServerCookie(cookieStore, result.token);

		return NextResponse.json({
			message: result.message || "Login berhasil",
			token: result.token,
			user: {
				id: result.user.id,
				username: result.user.username,
				nama: result.user.nama,
				departemen: result.user.departemen,
				tmp_lahir: result.user.tmp_lahir,
				tgl_lahir: result.user.tgl_lahir,
				alamat: result.user.alamat,
				photo: result.user.photo,
			},
		});
	} catch (error) {
		if (error?.status === 429) {
			const retryAfterSeconds = error.retryAfterSeconds || 60;
			return NextResponse.json(
				{ message: error.message },
				{
					status: 429,
					headers: {
						"Retry-After": String(retryAfterSeconds),
					},
				}
			);
		}

		if (error?.status === 400 || error?.status === 401 || error?.status === 403) {
			return NextResponse.json(
				{ message: error.message },
				{ status: error.status }
			);
		}

		console.error("Login error:", error?.status || 500);
		return NextResponse.json(
			{ message: "Terjadi kesalahan pada server" },
			{ status: 500 }
		);
	}
}
