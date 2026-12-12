import { prisma, recordAudit } from "@wehadir/db";
import { jsonOk, readJsonBody, type CompanyContract } from "@wehadir/shared";
import { requireGatewayAuth } from "@/lib/context";
import { ensureCompanySchema } from "./schemas";

export async function ensureCompanyInternalService(request: Request): Promise<Response> {
  requireGatewayAuth(request);

  const body = ensureCompanySchema.parse(await readJsonBody(request));

  const company = await prisma.company.create({
    data: {
      name: body.companyName,
      address: body.companyAddress ?? undefined,
    },
  });

  await recordAudit({
    actorUserId: null,
    action: "company.create",
    entityType: "company",
    entityId: company.id,
    metadata: { via: "auth-service", name: company.name },
    ip: null,
  });

  const response: CompanyContract = {
    id: company.id,
    name: company.name,
    address: company.address ?? null,
    workStartTime: company.workStartTime,
    workEndTime: company.workEndTime,
    lateToleranceMinutes: company.lateToleranceMinutes ?? null,
    createdAt: company.createdAt.toISOString(),
  };

  return jsonOk(response, 201);
}
