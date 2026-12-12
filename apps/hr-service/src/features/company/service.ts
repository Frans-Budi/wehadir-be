import type { Company } from "@wehadir/db";
import { prisma, recordAudit } from "@wehadir/db";
import {
  ApiError,
  jsonOk,
  readJsonBody,
  timeToMinutes,
  type CompanyContract,
} from "@wehadir/shared";
import { requireCompanyId, requireHrRole, requireSessionContext } from "@/lib/context";
import { updateCompanySchema } from "./schemas";

function toContract(company: Company): CompanyContract {
  return {
    id: company.id,
    name: company.name,
    address: company.address ?? null,
    workStartTime: company.workStartTime,
    workEndTime: company.workEndTime,
    lateToleranceMinutes: company.lateToleranceMinutes ?? null,
    createdAt: company.createdAt.toISOString(),
  };
}

/** GET /api/company */
export async function getCompanyService(request: Request): Promise<Response> {
  const user = requireSessionContext(request);
  const companyId = requireCompanyId(user);

  const company = await prisma.company.findUnique({ where: { id: companyId } });

  if (!company) {
    throw new ApiError(404, "COMPANY_NOT_FOUND", "Perusahaan tidak ditemukan.");
  }

  return jsonOk(toContract(company));
}

/** PATCH /api/company — HR only, with cross-field window validation. */
export async function updateCompanyService(request: Request): Promise<Response> {
  const user = requireSessionContext(request);
  requireHrRole(user);

  const companyId = requireCompanyId(user);

  const body = updateCompanySchema.parse(await readJsonBody(request));

  const existing = await prisma.company.findUnique({ where: { id: companyId } });

  if (!existing) {
    throw new ApiError(404, "COMPANY_NOT_FOUND", "Perusahaan tidak ditemukan.");
  }

  // Validate the merged window (patched fields on top of current values).
  const merged = {
    workStartTime: body.workStartTime ?? existing.workStartTime,
    workEndTime: body.workEndTime ?? existing.workEndTime,
  };

  if (timeToMinutes(merged.workEndTime) <= timeToMinutes(merged.workStartTime)) {
    throw new ApiError(400, "VALIDATION_ERROR", "Jam keluar harus setelah jam masuk.", {
      field: "workEndTime",
    });
  }

  const updated = await prisma.company.update({
    where: { id: companyId },
    data: {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.address !== undefined ? { address: body.address } : {}),
      ...(body.workStartTime !== undefined ? { workStartTime: body.workStartTime } : {}),
      ...(body.workEndTime !== undefined ? { workEndTime: body.workEndTime } : {}),
      ...(body.lateToleranceMinutes !== undefined
        ? { lateToleranceMinutes: body.lateToleranceMinutes }
        : {}),
    },
  });

  await recordAudit({
    actorUserId: user.id,
    action: "company.update",
    entityType: "company",
    entityId: companyId,
    metadata: { fields: Object.keys(body) },
    ip: null,
  });

  return jsonOk(toContract(updated));
}
