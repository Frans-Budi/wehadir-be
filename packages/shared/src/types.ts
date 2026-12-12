export type Role = "employee" | "hr_admin";

export interface AuthUserLike {
  id: string;
  name: string;
  email: string;
  role: string;
  employeeId?: string | null;
  companyId?: string | null;
}

export interface ContractAuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  employeeId: string | null;
  companyId: string | null;
  companyName: string | null;
}

export interface CompanyContract {
  id: string;
  name: string;
  address: string | null;
  /** "HH:mm" in Asia/Jakarta. */
  workStartTime: string;
  workEndTime: string;
  lateToleranceMinutes: number | null;
  createdAt: string;
}

export type EmployeeStatus = "active" | "inactive";

export interface EmployeeContract {
  id: string;
  companyId: string;
  fullName: string;
  email: string;
  status: EmployeeStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface EmployeeSummary {
  total: number;
  active: number;
  inactive: number;
}

export interface EmployeesResponse extends Paginated<EmployeeContract> {
  summary: EmployeeSummary;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  /** YYYY-MM-DD in Asia/Jakarta. */
  workDate: string;
  checkInAt: string;
  photoUrl: string | null;
  photoMime: string;
  photoSize: number;
  note?: string | null;
  checkOutAt?: string | null;
  checkOutNote?: string | null;
  checkOutPhotoUrl?: string | null;
}

export interface AttendanceSummary {
  total: number;
  today: number;
}

export interface AttendanceResponse extends Paginated<AttendanceRecord> {
  summary: AttendanceSummary;
}
export interface DailyAttendanceSummary {
  date: string;
  activeEmployees: number;
  present: number;
  late: number;
  onLeave: number;
  pendingLeave: number;
  notCheckedIn: number;
}

export type AttendanceCorrectionType = "clock_in" | "clock_out";

export type AttendanceCorrectionStatus = "pending" | "approved" | "rejected";

export interface AttendanceCorrection {
  id: string;
  employeeId: string;
  employeeName: string;
  /** YYYY-MM-DD in Asia/Jakarta. */
  workDate: string;
  /** "HH:mm" WIB asserted by the employee. */
  time: string;
  type: AttendanceCorrectionType;
  reason: string;
  status: AttendanceCorrectionStatus;
  createdAt: string;
  decidedAt: string | null;
}

export type LeaveType = "cuti" | "izin" | "sakit";

export type LeaveDurationType = "day" | "hour";

export type LeaveStatus = "pending" | "approved" | "rejected";

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  type: LeaveType;
  durationType: LeaveDurationType;
  status: LeaveStatus;
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  reason: string;
  attachmentUrl: string | null;
  createdAt: string;
  decidedAt: string | null;
}

export interface LeaveSummary {
  pending: number;
  approved: number;
  rejected: number;
}

export interface LeavesResponse extends Paginated<LeaveRequest> {
  summary: LeaveSummary;
}
