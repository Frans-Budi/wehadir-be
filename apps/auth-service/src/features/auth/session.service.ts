import type { AuthUser } from "@/lib/auth";
import { auth } from "@/lib/auth";
import { prisma } from "@wehadir/db";
import { ApiError, jsonOk, jsonWithCookies, readJsonBody } from "@wehadir/shared";
import { recordAudit } from "@wehadir/db";
import { getClientIp, rateLimitOrThrow } from "@wehadir/shared";
import { getAuthSession, requireSession, toContractAuthUser } from "@/lib/auth-session";
import { loginSchema } from "./schemas";
import {
  accountInactiveError,
  authResponseError,
  unauthenticatedError,
} from "./better-auth-errors";
import { getCompanyById, toAuthResponseUser } from "./contract-user";

/**
 * POST /api/auth/login
 */
export async function loginService(request: Request): Promise<Response> {
  rateLimitOrThrow("auth:login", getClientIp(request), { window: 60, max: 10 });

  const body = loginSchema.parse(await readJsonBody(request));
  const email = body.email.toLowerCase();

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true, isActive: true },
  });

  if (existing && !existing.isActive) throw accountInactiveError();

  const authResponse = (await auth.api.signInEmail({
    body: { email, password: body.password },
    asResponse: true,
  })) as Response;

  if (!authResponse.ok) {
    const failure = await authResponseError(authResponse);

    if (failure?.code === "EMAIL_NOT_VERIFIED") {
      throw new ApiError(
        403,
        "EMAIL_NOT_VERIFIED",
        "Email belum diverifikasi. Periksa email Anda untuk kode verifikasi.",
      );
    }

    throw new ApiError(401, "INVALID_CREDENTIALS", "Email atau password salah.");
  }

  const { user } = (await authResponse.json()) as { user: AuthUser };

  if (!user.isActive) {
    await prisma.session.deleteMany({ where: { userId: user.id } });
    throw accountInactiveError();
  }

  const company = await getCompanyById(user.companyId);

  await recordAudit({
    actorUserId: user.id,
    action: "auth.login",
    entityType: "user",
    entityId: user.id,
    ip: getClientIp(request),
  });

  return jsonWithCookies({ user: toAuthResponseUser(user, company) }, authResponse);
}

/** POST /api/auth/logout */
export async function logoutService(request: Request): Promise<Response> {
  const session = await getAuthSession(request);

  if (!session || !session.user) throw unauthenticatedError();

  const authResponse = (await auth.api.signOut({
    headers: request.headers,
    asResponse: true,
  })) as Response;

  await recordAudit({
    actorUserId: session.user.id,
    action: "auth.logout",
    entityType: "user",
    entityId: session.user.id,
    ip: getClientIp(request),
  });

  return jsonWithCookies({ success: true }, authResponse);
}

/** GET /api/auth/me */
export async function meService(request: Request): Promise<Response> {
  const session = await requireSession(request);
  const company = await getCompanyById(session.user.companyId);

  return jsonOk({ user: toContractAuthUser(session.user, company) });
}
