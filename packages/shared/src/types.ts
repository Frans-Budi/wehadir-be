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
