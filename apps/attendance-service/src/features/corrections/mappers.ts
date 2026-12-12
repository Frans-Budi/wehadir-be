import type { AttendanceCorrection } from "@wehadir/db";

export type CorrectionType = AttendanceCorrection["type"];

export interface CorrectionContract {
  id: string;
  employeeId: string;
  employeeName: string;
  workDate: string;
  time: string;
  type: CorrectionType;
  reason: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  decidedAt: string | null;
}

export function toCorrectionContract(
  correction: AttendanceCorrection,
  employeeName: string,
): CorrectionContract {
  return {
    id: correction.id,
    employeeId: correction.employeeId,
    employeeName,
    workDate: correction.workDate.toISOString().slice(0, 10),
    time: correction.time,
    type: correction.type,
    reason: correction.reason,
    status: correction.status,
    createdAt: correction.createdAt.toISOString(),
    decidedAt: correction.decidedAt?.toISOString() ?? null,
  };
}
