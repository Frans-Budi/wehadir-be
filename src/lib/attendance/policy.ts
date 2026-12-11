import { getJakartaMinutesFromIso, timeToMinutes } from "../time";

export const DEFAULT_WORK_START_TIME = "09:00";
export const DEFAULT_WORK_END_TIME = "17:00";
export const LATE_TOLERANCE_MAX_MINUTES = 180;

export const CLOCK_IN_EARLY_MINUTES = 60;
export const CLOCK_OUT_GRACE_MINUTES = 60;

export type WorkPolicy = {
  workStartTime: string;
  workEndTime: string;
  lateToleranceMinutes: number | null;
};

export type WorkPolicyInput =
  | Partial<Pick<WorkPolicy, "workStartTime" | "workEndTime" | "lateToleranceMinutes">>
  | null
  | undefined;

export function getWorkPolicy(input?: WorkPolicyInput): WorkPolicy {
  return {
    workStartTime: input?.workStartTime ?? DEFAULT_WORK_START_TIME,
    workEndTime: input?.workEndTime ?? DEFAULT_WORK_END_TIME,
    lateToleranceMinutes: input?.lateToleranceMinutes ?? null,
  };
}

export type AttendanceDayStatus = "present" | "late";

export function getAttendanceDayStatus(
  checkInAt: string | Date,
  policyInput?: WorkPolicyInput,
): AttendanceDayStatus {
  const policy = getWorkPolicy(policyInput);
  const lateAfter =
    timeToMinutes(policy.workStartTime) + Math.max(0, policy.lateToleranceMinutes ?? 0);

  return getJakartaMinutesFromIso(checkInAt) > lateAfter ? "late" : "present";
}

export function getClockInWindow(policyInput?: WorkPolicyInput): {
  opensAt: number;
} {
  const policy = getWorkPolicy(policyInput);
  return {
    opensAt: Math.max(0, timeToMinutes(policy.workStartTime) - CLOCK_IN_EARLY_MINUTES),
  };
}

export function getClockOutWindow(policyInput?: WorkPolicyInput): {
  opensAt: number;
  closesAt: number;
} {
  const policy = getWorkPolicy(policyInput);
  const workEnd = timeToMinutes(policy.workEndTime);
  return {
    opensAt: workEnd,
    closesAt: workEnd + CLOCK_OUT_GRACE_MINUTES,
  };
}
