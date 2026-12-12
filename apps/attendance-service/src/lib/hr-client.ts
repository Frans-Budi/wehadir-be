import { env } from "@/lib/env";
import { ApiError } from "@wehadir/shared";

export interface EmployeeLite {
  id: string;
  fullName: string;
  email: string;
  status: "active" | "inactive";
}

interface CacheEntry {
  fetchedAt: number;
  byId: Map<string, EmployeeLite>;
}

const ROSTER_TTL_MS = 30_000;

const rosterCache = new Map<string, CacheEntry>();

function isFresh(entry: CacheEntry): boolean {
  return Date.now() - entry.fetchedAt < ROSTER_TTL_MS;
}

export function invalidateRoster(companyId: string): void {
  rosterCache.delete(companyId);
}

export async function getRoster(companyId: string): Promise<Map<string, EmployeeLite>> {
  const cached = rosterCache.get(companyId);

  if (cached && isFresh(cached)) return cached.byId;

  const token = env.INTERNAL_API_TOKEN;

  if (!token) {
    throw new Error("INTERNAL_API_TOKEN is required for attendance-service internal calls");
  }

  const response = await fetch(
    `${env.HR_SERVICE_URL}/api/internal/companies/${companyId}/employees`,
    { headers: { "x-internal-token": token }, cache: "no-store" },
  );

  if (!response.ok) {
    let envelope: { error?: { code?: unknown; message?: unknown } } = {};

    try {
      envelope = (await response.json()) as typeof envelope;
    } catch {}

    const error = envelope.error ?? {};

    throw new ApiError(
      response.status,
      typeof error.code === "string" ? error.code : "INTERNAL_SERVER_ERROR",
      typeof error.message === "string" ? error.message : "Panggilan ke hr-service (roster) gagal.",
    );
  }

  const body = (await response.json()) as { items: EmployeeLite[] };

  const byId = new Map(body.items.map((employee) => [employee.id, employee]));
  rosterCache.set(companyId, { fetchedAt: Date.now(), byId });

  return byId;
}

export async function getEmployeeName(companyId: string, employeeId: string): Promise<string> {
  const roster = await getRoster(companyId);
  return roster.get(employeeId)?.fullName ?? "";
}

export async function getEmployeeStatus(
  companyId: string,
  employeeId: string,
): Promise<"active" | "inactive" | null> {
  const roster = await getRoster(companyId);
  return roster.get(employeeId)?.status ?? null;
}

export async function assertEmployeeActive(companyId: string, employeeId: string): Promise<void> {
  const status = await getEmployeeStatus(companyId, employeeId);

  if (status === null) {
    throw new ApiError(404, "EMPLOYEE_NOT_FOUND", "Karyawan tidak ditemukan.");
  }

  if (status === "inactive") {
    throw new ApiError(403, "EMPLOYEE_INACTIVE", "Akun karyawan tidak aktif.");
  }
}
