import { env } from "@/lib/env";
import { prisma, recordAudit } from "@wehadir/db";
import { ApiError, type CompanyContract } from "@wehadir/shared";

export async function ensureCompanyForUser(
  userId: string,
  ip?: string | null,
): Promise<{ companyId: string } | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, companyId: true },
  });

  if (!user) return null;
  if (user.companyId) return { companyId: user.companyId };

  const pending = await prisma.pendingRegistration.findUnique({ where: { userId } });
  if (!pending) return null;

  let companyId = pending.companyId;
  if (!companyId) {
    const token = env.INTERNAL_API_TOKEN;
    if (!token) {
      throw new Error("INTERNAL_API_TOKEN is required to reach hr-service");
    }

    let response: Response;

    try {
      response = await fetch(`${env.HR_SERVICE_URL}/api/internal/companies/ensure`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-internal-token": token,
        },
        body: JSON.stringify({
          companyName: pending.companyName,
          companyAddress: pending.companyAddress ?? undefined,
        }),
      });
    } catch (error) {
      console.error("[auth] hr-service unreachable (ensureCompany):", error);
      throw new ApiError(
        500,
        "INTERNAL_SERVER_ERROR",
        "Gagal menyiapkan perusahaan. Silakan coba lagi.",
      );
    }

    if (!response.ok) {
      console.error("[auth] hr-service ensureCompany failed:", response.status);
      throw new ApiError(
        500,
        "INTERNAL_SERVER_ERROR",
        "Gagal menyiapkan perusahaan. Silakan coba lagi.",
      );
    }

    const company = (await response.json()) as CompanyContract;
    companyId = company.id;

    // Remember the created company BEFORE linking, so a retry cannot create a
    // second company if the link step below ever fails.
    await prisma.pendingRegistration.update({
      where: { userId },
      data: { companyId },
    });
  }

  await prisma.user.update({
    where: { id: userId },
    data: { companyId, role: "hr_admin" },
  });

  await prisma.pendingRegistration.delete({ where: { userId } }).catch((error) => {
    console.error("[auth] failed to consume pending registration:", error);
  });

  await recordAudit({
    actorUserId: userId,
    action: "company.link_owner",
    entityType: "company",
    entityId: companyId,
    metadata: { via: "email-verification" },
    ip: ip ?? null,
  });

  return { companyId };
}
