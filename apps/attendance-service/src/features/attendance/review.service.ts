import type { Attendance } from "@wehadir/db";
import { prisma } from "@wehadir/db";
import {
  ApiError,
  cloudinaryStorage,
  getAttendanceDayStatus,
  getJakartaDateString,
  getWorkPolicy,
  jakartaDateToUtcMidnight,
} from "@wehadir/shared";
import {
  requireCompanyId,
  requireHrRole,
  requireSessionContext,
  type GatewayUser,
} from "@/lib/context";
import { getEmployeeName, getEmployeeStatus, getRoster } from "@/lib/hr-client";
import { getCompanyPolicy } from "@/lib/policy";
import { attendanceListQuerySchema, parseDateString } from "./schemas";
import { dayStatusOf, toAttendanceRecord } from "./mappers";

const DEFAULT_PAGE_SIZE = 10;

async function findReadableAttendance(
  user: GatewayUser,
  attendanceId: string,
): Promise<Attendance> {
  const record = await prisma.attendance.findUnique({ where: { id: attendanceId } });

  if (!record) {
    throw new ApiError(404, "ATTENDANCE_NOT_FOUND", "Catatan absensi tidak ditemukan.");
  }

  if (user.role === "hr_admin") {
    const companyId = requireCompanyId(user);
    const status = await getEmployeeStatus(companyId, record.employeeId);

    // Karyawan dari perusahaan lain tidak boleh dibaca — respons selalu 404.
    if (!status) {
      throw new ApiError(404, "ATTENDANCE_NOT_FOUND", "Catatan absensi tidak ditemukan.");
    }

    return record;
  }

  if (user.employeeId === record.employeeId) return record;

  throw new ApiError(403, "FORBIDDEN", "Anda tidak memiliki akses ke catatan ini.");
}

/** GET /api/attendance */
export async function listAttendanceService(request: Request): Promise<Response> {
  const user = requireSessionContext(request);
  requireHrRole(user);
  const companyId = requireCompanyId(user);

  const query = attendanceListQuerySchema.parse(
    Object.fromEntries(new URL(request.url).searchParams),
  );

  const roster = await getRoster(companyId);
  const allIds = [...roster.keys()];

  // Filter nama (query) → batasi ke employeeId yang namanya cocok.
  let scopedIds = allIds;
  const searchTerm = query.query?.toLowerCase();

  if (searchTerm) {
    scopedIds = scopedIds.filter((id) =>
      roster.get(id)?.fullName.toLowerCase().includes(searchTerm),
    );
  }

  if (query.employeeId) scopedIds = scopedIds.filter((id) => id === query.employeeId);

  const where = {
    employeeId: { in: scopedIds },
    ...(query.date ? { workDate: new Date(`${query.date}T00:00:00.000Z`) } : {}),
  };

  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;

  const [items, total, companyTotal, todayTotal] = await prisma.$transaction([
    prisma.attendance.findMany({
      where,
      orderBy: { checkInAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.attendance.count({ where }),
    prisma.attendance.count({ where: { employeeId: { in: allIds } } }),
    prisma.attendance.count({
      where: {
        employeeId: { in: allIds },
        workDate: jakartaDateToUtcMidnight(getJakartaDateString()),
      },
    }),
  ]);

  const itemsResponse = await Promise.all(
    items.map(async (record) =>
      toAttendanceRecord(record, await getEmployeeName(companyId, record.employeeId)),
    ),
  );

  return Response.json({
    items: itemsResponse,
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    summary: { total: companyTotal, today: todayTotal },
  });
}

/** GET /api/attendance/{attendanceId} */
export async function getAttendanceService(
  request: Request,
  context: { params: Promise<{ attendanceId: string }> },
): Promise<Response> {
  const user = requireSessionContext(request);
  const companyId = requireCompanyId(user);

  const { attendanceId } = await context.params;
  const record = await findReadableAttendance(user, attendanceId);

  return Response.json(
    await toAttendanceRecord(record, await getEmployeeName(companyId, record.employeeId)),
  );
}

/** GET /api/attendance/{attendanceId}/photo-url */
export async function photoUrlService(
  request: Request,
  context: { params: Promise<{ attendanceId: string }> },
): Promise<Response> {
  const user = requireSessionContext(request);

  const { attendanceId } = await context.params;
  const record = await findReadableAttendance(user, attendanceId);

  const clock = new URL(request.url).searchParams.get("clock");
  const key = clock === "check_out" ? record.checkOutPhotoKey : record.checkInPhotoKey;

  if (!key) {
    throw new ApiError(404, "PHOTO_NOT_FOUND", "Foto check-in tidak tersedia.");
  }

  return Response.json(await cloudinaryStorage.signedImageUrl(key));
}

/** GET /api/attendance/daily-summary */
export async function dailySummaryService(request: Request): Promise<Response> {
  const user = requireSessionContext(request);
  requireHrRole(user);
  const companyId = requireCompanyId(user);

  const date = parseDateString(new URL(request.url).searchParams.get("date"));
  const dayStart = jakartaDateToUtcMidnight(date);

  const roster = await getRoster(companyId);
  const activeIds = [...roster.values()].filter((e) => e.status === "active").map((e) => e.id);

  const [records, overlappingLeaves, approvedClockIns, policy] = await Promise.all([
    prisma.attendance.findMany({
      where: { employeeId: { in: activeIds }, workDate: dayStart },
      select: { employeeId: true, checkInAt: true },
    }),
    prisma.leaveRequest.findMany({
      where: {
        employeeId: { in: activeIds },
        status: { in: ["pending", "approved"] },
        startDate: { lte: dayStart },
        endDate: { gte: dayStart },
      },
      select: { employeeId: true, status: true },
    }),

    prisma.attendanceCorrection.findMany({
      where: {
        employeeId: { in: activeIds },
        status: "approved",
        type: "clock_in",
        workDate: dayStart,
      },
      orderBy: { createdAt: "desc" },
      select: { employeeId: true, time: true },
    }),
    getCompanyPolicy(companyId),
  ]);

  let present = 0;
  let late = 0;

  for (const record of records) {
    const status = dayStatusOf(record as Attendance, policy);

    if (status === "late") late += 1;
    else present += 1;
  }

  const recordedIds = new Set(records.map((record) => record.employeeId));
  const correctedIds = new Set<string>();

  for (const correction of approvedClockIns) {
    if (recordedIds.has(correction.employeeId) || correctedIds.has(correction.employeeId)) {
      continue;
    }

    correctedIds.add(correction.employeeId);
    const status = getAttendanceDayStatus(
      new Date(`${date}T${correction.time}:00+07:00`),
      getWorkPolicy(policy),
    );

    if (status === "late") late += 1;
    else present += 1;
  }

  const activeSet = new Set(activeIds);
  const onLeave = overlappingLeaves.filter(
    (leave) => leave.status === "approved" && activeSet.has(leave.employeeId),
  ).length;
  const pendingLeave = overlappingLeaves.filter(
    (leave) => leave.status === "pending" && activeSet.has(leave.employeeId),
  ).length;

  return Response.json({
    date,
    activeEmployees: activeIds.length,
    present,
    late,
    onLeave,
    pendingLeave,
    notCheckedIn: Math.max(0, activeIds.length - present - late - onLeave - pendingLeave),
  });
}
