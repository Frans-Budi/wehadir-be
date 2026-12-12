import type { Attendance } from "@wehadir/db";
import type { AttendanceRecord, DailyAttendanceSummary } from "@wehadir/shared";
import { getWorkPolicy, getAttendanceDayStatus } from "@wehadir/shared";
import { signPhotoUrl } from "./photo";

export async function toAttendanceRecord(
  record: Attendance,
  employeeName: string,
): Promise<AttendanceRecord> {
  const [photoUrl, checkOutPhotoUrl] = await Promise.all([
    signPhotoUrl(record.checkInPhotoKey),
    signPhotoUrl(record.checkOutPhotoKey),
  ]);

  return {
    id: record.id,
    employeeId: record.employeeId,
    employeeName,
    workDate: record.workDate.toISOString().slice(0, 10),
    checkInAt: record.checkInAt.toISOString(),
    photoUrl,
    photoMime: record.checkInPhotoMime ?? "",
    photoSize: record.checkInPhotoSize ?? 0,
    note: record.checkInNote,
    checkOutAt: record.checkOutAt?.toISOString() ?? null,
    checkOutNote: record.checkOutNote,
    checkOutPhotoUrl,
  };
}

export async function toAttendanceRecords(
  records: Attendance[],
  nameOf: (employeeId: string) => Promise<string>,
): Promise<AttendanceRecord[]> {
  return Promise.all(
    records.map(async (record) => toAttendanceRecord(record, await nameOf(record.employeeId))),
  );
}

export function toDailySummary(input: {
  date: string;
  activeEmployees: number;
  present: number;
  late: number;
  onLeave: number;
  pendingLeave: number;
}): DailyAttendanceSummary {
  const { date, activeEmployees, present, late, onLeave, pendingLeave } = input;

  return {
    date,
    activeEmployees,
    present,
    late,
    onLeave,
    pendingLeave,
    notCheckedIn: Math.max(0, activeEmployees - present - late - onLeave - pendingLeave),
  };
}

export function dayStatusOf(
  record: Attendance,
  policy: {
    workStartTime: string;
    workEndTime: string;
    lateToleranceMinutes: number | null;
  },
): "present" | "late" {
  return getAttendanceDayStatus(record.checkInAt, getWorkPolicy(policy));
}
