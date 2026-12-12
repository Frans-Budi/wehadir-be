import type { Attendance } from "@wehadir/db";
import { Prisma, prisma, recordAudit } from "@wehadir/db";
import {
  ApiError,
  getClientIp,
  getClockInWindow,
  getClockOutWindow,
  getJakartaDateString,
  getJakartaNowMinutes,
  jakartaDateToUtcMidnight,
  rateLimitOrThrow,
} from "@wehadir/shared";
import { requireEmployeeIdentity } from "@/lib/context";
import { getEmployeeName, assertEmployeeActive } from "@/lib/hr-client";
import { dateQuerySchema } from "./schemas";
import { preparePhoto, removePhotoObject, storePhoto } from "./photo";
import { toAttendanceRecord, toAttendanceRecords } from "./mappers";
import {
  CLOCK_RATE_LIMIT,
  duplicateAttendanceError,
  findAttendanceForDay,
  formatClock,
  loadPolicy,
  readClockForm,
} from "./clock.helpers";

/** POST /api/attendance/check-in */
export async function checkInService(request: Request): Promise<Response> {
  const { user, companyId, employeeId } = requireEmployeeIdentity(request);
  rateLimitOrThrow("clock", employeeId, CLOCK_RATE_LIMIT);

  const { photo, note } = await readClockForm(request);
  const prepared = await preparePhoto(photo);

  await assertEmployeeActive(companyId, employeeId);

  const workDate = getJakartaDateString();
  const existing = await findAttendanceForDay(employeeId, workDate);

  if (existing) throw duplicateAttendanceError(workDate);

  const policy = await loadPolicy(companyId);
  const clockInWindow = getClockInWindow(policy);

  if (getJakartaNowMinutes() < clockInWindow.opensAt) {
    throw new ApiError(
      400,
      "CLOCK_IN_TOO_EARLY",
      `Clock in baru dibuka pukul ${formatClock(clockInWindow.opensAt)} WIB.`,
      { opensAt: clockInWindow.opensAt },
    );
  }

  const stored = await storePhoto({ ...prepared, companyId, employeeId, clock: "check_in" });

  let attendance: Attendance;

  try {
    attendance = await prisma.attendance.create({
      data: {
        employeeId,
        workDate: jakartaDateToUtcMidnight(workDate),
        checkInAt: new Date(),
        checkInNote: note,
        checkInPhotoKey: stored.key,
        checkInPhotoMime: prepared.mime,
        checkInPhotoSize: prepared.size,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      await removePhotoObject(stored.key);
      throw duplicateAttendanceError(workDate);
    }

    throw error;
  }

  await recordAudit({
    actorUserId: user.id,
    action: "attendance.check_in",
    entityType: "attendance",
    entityId: attendance.id,
    metadata: { workDate },
    ip: getClientIp(request),
  });

  return Response.json(await toAttendanceRecord(attendance, user.name), { status: 201 });
}

/** POST /api/attendance/check-out */
export async function checkOutService(request: Request): Promise<Response> {
  const { user, companyId, employeeId } = requireEmployeeIdentity(request);
  rateLimitOrThrow("clock", employeeId, CLOCK_RATE_LIMIT);

  const { photo, note } = await readClockForm(request);
  const prepared = await preparePhoto(photo);

  await assertEmployeeActive(companyId, employeeId);

  const workDate = getJakartaDateString();
  const attendance = await findAttendanceForDay(employeeId, workDate);

  if (!attendance) {
    throw new ApiError(
      400,
      "CHECK_IN_REQUIRED",
      "Anda belum clock in hari ini. Clock in dulu sebelum clock out.",
      { workDate },
    );
  }

  if (attendance.checkOutAt) {
    throw new ApiError(409, "CHECK_OUT_ALREADY_EXISTS", "Anda sudah clock out hari ini.", {
      workDate,
    });
  }

  const policy = await loadPolicy(companyId);
  const clockOutWindow = getClockOutWindow(policy);
  const nowMinutes = getJakartaNowMinutes();

  if (nowMinutes < clockOutWindow.opensAt) {
    throw new ApiError(
      400,
      "CLOCK_OUT_TOO_EARLY",
      `Clock out baru dapat dilakukan mulai pukul ${formatClock(clockOutWindow.opensAt)} WIB.`,
      { opensAt: clockOutWindow.opensAt },
    );
  }

  if (nowMinutes > clockOutWindow.closesAt) {
    throw new ApiError(
      400,
      "CLOCK_OUT_TOO_LATE",
      `Batas clock out pukul ${formatClock(clockOutWindow.closesAt)} WIB sudah terlewat. Ajukan Lupa Absen bila perlu.`,
      { closesAt: clockOutWindow.closesAt },
    );
  }

  const stored = await storePhoto({ ...prepared, companyId, employeeId, clock: "check_out" });

  const updated = await prisma.attendance.update({
    where: { id: attendance.id },
    data: {
      checkOutAt: new Date(),
      checkOutNote: note,
      checkOutPhotoKey: stored.key,
      checkOutPhotoMime: prepared.mime,
      checkOutPhotoSize: prepared.size,
    },
  });

  await recordAudit({
    actorUserId: user.id,
    action: "attendance.check_out",
    entityType: "attendance",
    entityId: updated.id,
    metadata: { workDate },
    ip: getClientIp(request),
  });

  return Response.json(await toAttendanceRecord(updated, user.name));
}

/** GET /api/attendance/me?date= */
export async function myAttendanceService(request: Request): Promise<Response> {
  const { user, employeeId } = requireEmployeeIdentity(request);
  const { date } = dateQuerySchema.parse(Object.fromEntries(new URL(request.url).searchParams));

  const attendance = await findAttendanceForDay(employeeId, date);

  if (!attendance) return Response.json(null);

  return Response.json(await toAttendanceRecord(attendance, user.name));
}

/** GET /api/attendance/history */
export async function myHistoryService(request: Request): Promise<Response> {
  const { companyId, employeeId } = requireEmployeeIdentity(request);

  const records = await prisma.attendance.findMany({
    where: { employeeId },
    orderBy: { workDate: "desc" },
  });

  const items = await toAttendanceRecords(records, () => getEmployeeName(companyId, employeeId));

  return Response.json({ items });
}
