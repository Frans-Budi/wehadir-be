import { env } from "@/lib/env";
import { ApiError, jsonOk } from "@/lib/http";
import { getAuthSession, toContractAuthUser } from "@/lib/auth-session";
import { getCompanyById } from "./contract-user";

/**
 * POST /api/internal/session/resolve
 */
export async function resolveInternalSession(request: Request): Promise<Response> {
  const expected = env.INTERNAL_API_TOKEN;
  const provided = request.headers.get("x-internal-token");

  if (!expected) {
    throw new ApiError(
      403,
      "FORBIDDEN",
      "Internal API belum dikonfigurasi. Set INTERNAL_API_TOKEN terlebih dahulu.",
    );
  }

  if (provided !== expected) {
    throw new ApiError(401, "UNAUTHENTICATED", "Token internal tidak valid.");
  }

  const session = await getAuthSession(request);

  if (!session || !session.user) {
    return Response.json(
      { error: { code: "UNAUTHENTICATED", message: "Sesi tidak ditemukan." } },
      { status: 401 },
    );
  }

  if (!session.user.isActive) {
    return Response.json(
      { error: { code: "ACCOUNT_INACTIVE", message: "Akun ini nonaktif." } },
      { status: 403 },
    );
  }

  const company = await getCompanyById(session.user.companyId);

  return jsonOk({
    user: toContractAuthUser(session.user, company),
    session: { expiresAt: session.session.expiresAt.toISOString() },
  });
}
