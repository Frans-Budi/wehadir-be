import { prisma } from "@/lib/prisma";
import { recordAudit } from "@/lib/audit";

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

  const company = await prisma.company.create({
    data: {
      name: pending.companyName,
      address: pending.companyAddress ?? undefined,
    },
  });

  await prisma.user.update({
    where: { id: userId },
    data: { companyId: company.id, role: "hr_admin" },
  });

  await prisma.pendingRegistration.delete({ where: { userId } }).catch((error) => {
    console.error("[auth] failed to consume pending registration:", error);
  });

  await recordAudit({
    actorUserId: userId,
    action: "company.create",
    entityType: "company",
    entityId: company.id,
    metadata: { via: "email-verification", name: company.name },
    ip: ip ?? null,
  });

  return { companyId: company.id };
}
