import { auth } from "@/lib/auth";
import { prisma } from "@wehadir/db";
import { jsonOk, readJsonBody } from "@wehadir/shared";
import { recordAudit } from "@wehadir/db";
import { getClientIp } from "@wehadir/shared";
import { requireSession, toContractAuthUser } from "@/lib/auth-session";
import { profileSchema } from "./schemas";
import { unauthenticatedError } from "./better-auth-errors";
import { getCompanyById } from "./contract-user";

/**
 * PATCH /api/auth/profile
 */
export async function updateProfileService(request: Request): Promise<Response> {
  const session = await requireSession(request);

  const body = profileSchema.parse(await readJsonBody(request));

  const authResponse = (await auth.api.updateUser({
    headers: request.headers,
    body: { name: body.name },
    asResponse: true,
  })) as Response;

  if (!authResponse.ok) {
    throw unauthenticatedError();
  }

  const updated = await prisma.user.findUnique({ where: { id: session.user.id } });

  if (!updated) throw unauthenticatedError();

  const company = await getCompanyById(updated.companyId);

  await recordAudit({
    actorUserId: updated.id,
    action: "auth.profile_update",
    entityType: "user",
    entityId: updated.id,
    metadata: { name: body.name },
    ip: getClientIp(request),
  });

  return jsonOk({ user: toContractAuthUser(updated, company) });
}
