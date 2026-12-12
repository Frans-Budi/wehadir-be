import type { Attendance } from "@wehadir/db";
import { prisma } from "@wehadir/db";
import { ApiError, jakartaDateToUtcMidnight } from "@wehadir/shared";

export const CLOCK_RATE_LIMIT = { window: 60, max: 30 };

export function duplicateAttendanceError(workDate: string): ApiError {
  return new ApiError(
    409,
    "ATTENDANCE_ALREADY_EXISTS",
    "Anda sudah clock in hari ini. Satu clock in per hari kerja.",
    { workDate },
  );
}

function readNote(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string") return null;

  const note = value.trim();

  return note || null;
}

export async function readClockForm(
  request: Request,
): Promise<{ photo: unknown; note: string | null }> {
  let form: FormData;

  try {
    form = await request.formData();
  } catch {
    throw new ApiError(400, "INVALID_BODY", "Foto clock in tidak ditemukan.");
  }

  return { photo: form.get("photo"), note: readNote(form.get("note")) };
}

export async function loadPolicy(companyId: string) {
  return prisma.company.findUnique({
    where: { id: companyId },
    select: { workStartTime: true, workEndTime: true, lateToleranceMinutes: true },
  });
}

export function formatClock(minutes: number): string {
  const hour = String(Math.floor(minutes / 60)).padStart(2, "0");
  const minute = String(minutes % 60).padStart(2, "0");

  return `${hour}.${minute}`;
}

export function findAttendanceForDay(
  employeeId: string,
  workDate: string,
): Promise<Attendance | null> {
  return prisma.attendance.findUnique({
    where: { employeeId_workDate: { employeeId, workDate: jakartaDateToUtcMidnight(workDate) } },
  });
}
