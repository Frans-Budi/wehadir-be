import { jsonOk } from "@wehadir/shared";
import { getAuthSession, toContractAuthUser } from "@/lib/auth-session";
import { getCompanyById } from "./contract-user";
import { requireInternalToken } from "./internal-guard";

/**
 * POST /api/internal/session/resolve
 */
export async function resolveInternalSession(request: Request): Promise<Response> {
  requireInternalToken(request);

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
