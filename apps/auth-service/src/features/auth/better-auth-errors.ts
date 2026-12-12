import { ApiError } from "@wehadir/shared";

/**
 * Helpers for translating Better Auth's error objects into our error contract.
 */

export interface AuthFailure {
  code: string;
  message: string;
}

export function authErrorCode(error: unknown): string | null {
  if (error && typeof error === "object" && "body" in error) {
    const body = (error as { body?: { code?: unknown } }).body;

    if (body && typeof body.code === "string") return body.code;
  }

  return null;
}

export async function authResponseError(res: Response): Promise<AuthFailure | null> {
  if (res.ok) return null;

  let body: { code?: unknown; message?: unknown } = {};

  try {
    body = (await res.json()) as { code?: unknown; message?: unknown };
  } catch {}

  return {
    code: typeof body.code === "string" ? body.code : "",
    message: typeof body.message === "string" ? body.message : "",
  };
}

export function accountInactiveError(): ApiError {
  return new ApiError(
    403,
    "ACCOUNT_INACTIVE",
    "Akun ini nonaktif. Hubungi HR untuk mengaktifkan kembali.",
  );
}

export function unauthenticatedError(): ApiError {
  return new ApiError(401, "UNAUTHENTICATED", "Sesi Anda sudah berakhir. Silakan masuk kembali.");
}

export function verificationNotFoundError(): ApiError {
  return new ApiError(
    400,
    "VERIFICATION_NOT_FOUND",
    "Kode verifikasi tidak ditemukan atau sudah tidak berlaku.",
  );
}
