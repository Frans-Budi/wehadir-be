import { prisma } from "@wehadir/db";
import { getWorkPolicy, type WorkPolicy } from "@wehadir/shared";

export async function getCompanyPolicy(companyId: string): Promise<WorkPolicy> {
  const company = await prisma.company.findUnique({
    where: { id: companyId },
    select: { workStartTime: true, workEndTime: true, lateToleranceMinutes: true },
  });

  return getWorkPolicy(company);
}
