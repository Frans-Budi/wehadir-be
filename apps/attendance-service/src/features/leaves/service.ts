import type { LeaveRequest } from "@wehadir/db";
import { prisma, recordAudit } from "@wehadir/db";
import {
  ApiError,
  cloudinaryStorage,
  getClientIp,
  getJakartaDateString,
  jakartaDateToUtcMidnight,
  rateLimitOrThrow,
} from "@wehadir/shared";
import {
  requireCompanyId,
  requireEmployeeLink,
  requireHrRole,
  requireSessionContext,
} from "@/lib/context";
import { getEmployeeName, getEmployeeStatus, getRoster } from "@/lib/hr-client";
import {
  assertCalendarDate,
  createLeaveSchema,
  decideLeaveSchema,
  leavesQuerySchema,
  MAX_ATTACHMENT_BYTES,
  parseDataUrl,
} from "./schemas";

const CREATE_RATE_LIMIT = { window: 60, max: 20 };
const PAGE_SIZE = 10;

export type LeaveContract = {
  id: string;
  employeeId: string;
  employeeName: string;
  type: LeaveRequest["type"];
  durationType: LeaveRequest["durationType"];
  status: LeaveRequest["status"];
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  reason: string;
  attachmentUrl: string | null;
  createdAt: string;
  decidedAt: string | null;
};

export function toLeaveContract(leave: LeaveRequest, employeeName: string): LeaveContract {
  return {
    id: leave.id,
    employeeId: leave.employeeId,
    employeeName,
    type: leave.type,
    durationType: leave.durationType,
    status: leave.status,
    startDate: leave.startDate.toISOString().slice(0, 10),
    endDate: leave.endDate.toISOString().slice(0, 10),
    startTime: leave.startTime,
    endTime: leave.endTime,
    reason: leave.reason,
    attachmentUrl: null,
    createdAt: leave.createdAt.toISOString(),
    decidedAt: leave.decidedAt?.toISOString() ?? null,
  };
}

async function toLeaveContracts(
  leaves: LeaveRequest[],
  nameOf: (employeeId: string) => Promise<string>,
): Promise<LeaveContract[]> {
  return Promise.all(
    leaves.map(async (leave) => {
      const contract = toLeaveContract(leave, await nameOf(leave.employeeId));
      contract.attachmentUrl = leave.attachmentKey
        ? await signAttachment(leave.attachmentKey)
        : null;
      return contract;
    }),
  );
}

async function signAttachment(key: string): Promise<string | null> {
  const signed = await cloudinaryStorage.signedImageUrl(key);
  return signed.url;
}

/** GET /api/leaves */
export async function listLeavesService(request: Request): Promise<Response> {
  const user = requireSessionContext(request);
  const companyId = requireCompanyId(user);

  const { status, page: pageParam } = leavesQuerySchema.parse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  const page = pageParam ?? 1;

  const roster = await getRoster(companyId);

  const scope =
    user.role === "employee"
      ? { employeeId: requireEmployeeLink(user).employeeId }
      : { employeeId: { in: [...roster.keys()] } };

  const where = {
    ...scope,
    ...(status !== "all" ? { status } : {}),
  };

  const [items, total, pending, approved, rejected] = await prisma.$transaction([
    prisma.leaveRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.leaveRequest.count({ where: scope }),
    prisma.leaveRequest.count({ where: { ...scope, status: "pending" } }),
    prisma.leaveRequest.count({ where: { ...scope, status: "approved" } }),
    prisma.leaveRequest.count({ where: { ...scope, status: "rejected" } }),
  ]);

  const itemsResponse = await toLeaveContracts(items, (employeeId) =>
    getEmployeeName(companyId, employeeId),
  );

  return Response.json({
    items: itemsResponse,
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    summary: { pending, approved, rejected },
  });
}

/** GET /api/leaves/{leaveId} */
export async function getLeaveService(
  request: Request,
  context: { params: Promise<{ leaveId: string }> },
): Promise<Response> {
  const user = requireSessionContext(request);
  const companyId = requireCompanyId(user);

  const { leaveId } = await context.params;
  const leave = await findReadableLeave(user, leaveId);

  return Response.json(
    (await toLeaveContracts([leave], (id) => getEmployeeName(companyId, id)))[0],
  );
}

/** POST /api/leaves — pengajuan cuti/izin/sakit (US5). */
export async function createLeaveService(request: Request): Promise<Response> {
  const user = requireSessionContext(request);
  const { companyId, employeeId } = requireEmployeeLink(user);
  rateLimitOrThrow("leave-create", employeeId, CREATE_RATE_LIMIT);

  const body = createLeaveSchema.parse(await request.json().catch(() => null));

  // durationType hour = satu hari; endDate ikut startDate.
  const startDate = body.startDate;
  const endDate = body.durationType === "hour" ? startDate : (body.endDate ?? startDate);

  assertCalendarDate(startDate, "startDate");
  assertCalendarDate(endDate, "endDate");

  if (endDate < startDate) {
    throw new ApiError(
      400,
      "INVALID_DATE_RANGE",
      "Tanggal selesai tidak boleh sebelum tanggal mulai.",
      { field: "endDate" },
    );
  }

  if (startDate < getJakartaDateString()) {
    throw new ApiError(
      400,
      "INVALID_DATE",
      "Pengajuan tidak dapat dibuat untuk tanggal yang sudah lewat.",
      { field: "startDate" },
    );
  }

  if (body.durationType === "hour") {
    if (!body.startTime || !body.endTime) {
      throw new ApiError(400, "VALIDATION_ERROR", "Lengkapi waktu mulai dan waktu selesai.", {
        field: "startTime",
      });
    }

    if (body.endTime <= body.startTime) {
      throw new ApiError(400, "INVALID_TIME_RANGE", "Waktu selesai harus setelah waktu mulai.", {
        field: "endTime",
      });
    }
  }

  const status = await getEmployeeStatus(companyId, employeeId);

  if (status === null) {
    throw new ApiError(404, "EMPLOYEE_NOT_FOUND", "Karyawan tidak ditemukan.");
  }

  if (status === "inactive") {
    throw new ApiError(403, "EMPLOYEE_INACTIVE", "Akun karyawan tidak aktif.");
  }

  // Blokir tumpang tindih dengan pengajuan pending/approved milik sendiri.
  const overlap = await prisma.leaveRequest.findFirst({
    where: {
      employeeId,
      status: { in: ["pending", "approved"] },
      startDate: { lte: jakartaDateToUtcMidnight(endDate) },
      endDate: { gte: jakartaDateToUtcMidnight(startDate) },
    },
    select: { id: true, status: true },
  });

  if (overlap) {
    throw new ApiError(
      409,
      "LEAVE_OVERLAPS",
      `Anda sudah memiliki pengajuan ${overlap.status} pada rentang tanggal tersebut.`,
    );
  }

  const attachment = parseDataUrl(body.attachmentUrl);

  if (attachment && attachment.buffer.length > MAX_ATTACHMENT_BYTES) {
    throw new ApiError(400, "ATTACHMENT_TOO_LARGE", "Ukuran dokumen pendukung maksimal 5 MB.");
  }

  const attachmentKey = attachment
    ? (
        await cloudinaryStorage.putImage({
          buffer: attachment.buffer,
          mime: attachment.mime,
          folder: `wehadir/${companyId}/leaves/${employeeId}`,
        })
      ).key
    : null;

  const leave = await prisma.leaveRequest.create({
    data: {
      employeeId,
      type: body.type,
      durationType: body.durationType,
      status: "pending",
      startDate: jakartaDateToUtcMidnight(startDate),
      endDate: jakartaDateToUtcMidnight(endDate),
      startTime: body.durationType === "hour" ? body.startTime : null,
      endTime: body.durationType === "hour" ? body.endTime : null,
      reason: body.reason,
      attachmentKey,
      attachmentMime: attachment?.mime ?? null,
      attachmentSize: attachment?.buffer.length ?? null,
    },
  });

  await recordAudit({
    actorUserId: user.id,
    action: "leave.create",
    entityType: "leave_request",
    entityId: leave.id,
    metadata: { type: body.type, durationType: body.durationType, startDate, endDate },
    ip: getClientIp(request),
  });

  const [contract] = await toLeaveContracts([leave], () => getEmployeeName(companyId, employeeId));

  return Response.json(contract, { status: 201 });
}

/** PATCH /api/leaves/{leaveId} */
export async function decideLeaveService(
  request: Request,
  context: { params: Promise<{ leaveId: string }> },
): Promise<Response> {
  const user = requireSessionContext(request);
  requireHrRole(user);
  const companyId = requireCompanyId(user);

  const body = decideLeaveSchema.parse(await request.json().catch(() => null));
  const { leaveId } = await context.params;

  const leave = await prisma.leaveRequest.findUnique({ where: { id: leaveId } });

  if (!leave || !isInCompany(companyId, leave.employeeId)) {
    throw new ApiError(404, "LEAVE_NOT_FOUND", "Pengajuan cuti tidak ditemukan.");
  }

  if (leave.status !== "pending") {
    throw new ApiError(409, "LEAVE_ALREADY_DECIDED", "Pengajuan ini sudah diputuskan sebelumnya.");
  }

  const updated = await prisma.leaveRequest.update({
    where: { id: leave.id },
    data: { status: body.status, decidedByUserId: user.id, decidedAt: new Date() },
  });

  await recordAudit({
    actorUserId: user.id,
    action: "leave.decide",
    entityType: "leave_request",
    entityId: leave.id,
    metadata: { decision: body.status },
    ip: getClientIp(request),
  });

  const [contract] = await toLeaveContracts([updated], (id) => getEmployeeName(companyId, id));

  return Response.json(contract);
}

async function findReadableLeave(
  user: { role: string; employeeId: string | null; companyId: string | null },
  leaveId: string,
): Promise<LeaveRequest> {
  const leave = await prisma.leaveRequest.findUnique({ where: { id: leaveId } });

  if (!leave) {
    throw new ApiError(404, "LEAVE_NOT_FOUND", "Pengajuan cuti tidak ditemukan.");
  }

  if (user.role === "hr_admin") {
    const companyId = user.companyId;

    if (!companyId || !isInCompany(companyId, leave.employeeId)) {
      throw new ApiError(404, "LEAVE_NOT_FOUND", "Pengajuan cuti tidak ditemukan.");
    }

    return leave;
  }

  if (user.employeeId && user.employeeId === leave.employeeId) return leave;

  throw new ApiError(403, "FORBIDDEN", "Anda tidak memiliki akses ke pengajuan ini.");
}

async function isInCompany(companyId: string, employeeId: string): Promise<boolean> {
  const roster = await getRoster(companyId);
  return roster.has(employeeId);
}
