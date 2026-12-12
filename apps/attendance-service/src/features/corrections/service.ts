import { prisma, recordAudit } from "@wehadir/db";
import {
  ApiError,
  getClientIp,
  getJakartaDateString,
  jakartaDateToUtcMidnight,
  rateLimitOrThrow,
} from "@wehadir/shared";
import { requireEmployeeIdentity, requireHrIdentity } from "@/lib/context";
import { assertEmployeeActive, getEmployeeName, getRoster } from "@/lib/hr-client";
import {
  assertCalendarDate,
  createCorrectionSchema,
  correctionsQuerySchema,
  decideSchema,
} from "./schemas";
import { toCorrectionContract } from "./mappers";

const CREATE_RATE_LIMIT = { window: 60, max: 20 };

/** POST /api/attendance/corrections */
export async function createCorrectionService(request: Request): Promise<Response> {
  const { user, companyId, employeeId } = requireEmployeeIdentity(request);
  rateLimitOrThrow("correction-create", employeeId, CREATE_RATE_LIMIT);

  const body = createCorrectionSchema.parse(await request.json().catch(() => null));

  if (body.workDate > getJakartaDateString()) {
    throw new ApiError(
      400,
      "INVALID_DATE",
      "Pengajuan lupa absen hanya untuk tanggal hari ini atau sebelumnya.",
      { field: "workDate" },
    );
  }

  assertCalendarDate(body.workDate, "workDate");
  await assertEmployeeActive(companyId, employeeId);

  const duplicate = await prisma.attendanceCorrection.findFirst({
    where: {
      employeeId,
      workDate: jakartaDateToUtcMidnight(body.workDate),
      type: body.type,
      status: "pending",
    },
    select: { id: true },
  });

  if (duplicate) {
    throw new ApiError(
      409,
      "CORRECTION_ALREADY_EXISTS",
      `Pengajuan lupa absen ${body.type === "clock_in" ? "masuk" : "keluar"} untuk tanggal tersebut masih menunggu persetujuan.`,
    );
  }

  const correction = await prisma.attendanceCorrection.create({
    data: {
      employeeId,
      workDate: jakartaDateToUtcMidnight(body.workDate),
      time: body.time,
      type: body.type,
      reason: body.reason,
    },
  });

  await recordAudit({
    actorUserId: user.id,
    action: "attendance_correction.create",
    entityType: "attendance_correction",
    entityId: correction.id,
    metadata: { workDate: body.workDate, type: body.type },
    ip: getClientIp(request),
  });

  return Response.json(toCorrectionContract(correction, user.name), { status: 201 });
}

/** GET /api/attendance/corrections/me */
export async function myCorrectionsService(request: Request): Promise<Response> {
  const { companyId, employeeId } = requireEmployeeIdentity(request);

  const corrections = await prisma.attendanceCorrection.findMany({
    where: { employeeId },
    orderBy: { createdAt: "desc" },
  });

  const name = await getEmployeeName(companyId, employeeId);

  return Response.json({ items: corrections.map((item) => toCorrectionContract(item, name)) });
}

/** GET /api/attendance/corrections?status= */
export async function listCorrectionsService(request: Request): Promise<Response> {
  const { companyId } = requireHrIdentity(request);

  const { status } = correctionsQuerySchema.parse(
    Object.fromEntries(new URL(request.url).searchParams),
  );

  const roster = await getRoster(companyId);

  const corrections = await prisma.attendanceCorrection.findMany({
    where: {
      employeeId: { in: [...roster.keys()] },
      ...(status !== "all" ? { status } : {}),
    },
    orderBy: { createdAt: "desc" },
  });

  const items = corrections.map((item) =>
    toCorrectionContract(item, roster.get(item.employeeId)?.fullName ?? ""),
  );

  return Response.json({ items });
}

/** PATCH /api/attendance/corrections/{correctionId} */
export async function decideCorrectionService(
  request: Request,
  context: { params: Promise<{ correctionId: string }> },
): Promise<Response> {
  const { user, companyId } = requireHrIdentity(request);

  const body = decideSchema.parse(await request.json().catch(() => null));
  const { correctionId } = await context.params;

  const correction = await prisma.attendanceCorrection.findUnique({ where: { id: correctionId } });

  if (!correction || !(await isInCompany(companyId, correction.employeeId))) {
    throw new ApiError(404, "CORRECTION_NOT_FOUND", "Pengajuan lupa absen tidak ditemukan.");
  }

  if (correction.status !== "pending") {
    throw new ApiError(
      409,
      "CORRECTION_ALREADY_DECIDED",
      "Pengajuan ini sudah diputuskan sebelumnya.",
    );
  }

  const updated = await prisma.attendanceCorrection.update({
    where: { id: correction.id },
    data: { status: body.status, decidedByUserId: user.id, decidedAt: new Date() },
  });

  await recordAudit({
    actorUserId: user.id,
    action: "attendance_correction.decide",
    entityType: "attendance_correction",
    entityId: correction.id,
    metadata: { decision: body.status },
    ip: getClientIp(request),
  });

  return Response.json(
    toCorrectionContract(updated, await getEmployeeName(companyId, correction.employeeId)),
  );
}

async function isInCompany(companyId: string, employeeId: string): Promise<boolean> {
  const roster = await getRoster(companyId);
  return roster.has(employeeId);
}
