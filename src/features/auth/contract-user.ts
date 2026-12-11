import type { AuthUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { toContractAuthUser, type ContractAuthUser } from "@/lib/auth-session";

export function toAuthResponseUser(
  user: AuthUser,
  company: { id: string; name: string } | null,
): ContractAuthUser {
  return toContractAuthUser(user, company);
}

export async function getCompanyById(companyId: string | null | undefined) {
  if (!companyId) return null;

  return prisma.company.findUnique({
    where: { id: companyId },
    select: { id: true, name: true },
  });
}
