import { env } from "./env";
import { ApiError } from "@wehadir/shared";

export interface GatewayUser {
  id: string;
  name: string;
  email: string;
  role: "employee" | "hr_admin";
  companyId: string | null;
  employeeId: string | null;
}

export function requireGatewayAuth(request: Request): void {
  const expected = env.INTERNAL_API_TOKEN;
  const provided = request.headers.get("x-internal-token");

  if (!expected || provided !== expected) {
    throw new ApiError(401, "UNAUTHENTICATED", "Akses internal tidak valid.");
  }
}

export function requireSessionContext(request: Request): GatewayUser {
  requireGatewayAuth(request);

  const userId = request.headers.get("x-user-id");

  if (!userId) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sesi Anda sudah berakhir. Silakan masuk kembali.");
  }

  return {
    id: userId,
    name: safeDecode(request.headers.get("x-user-name")),
    email: request.headers.get("x-user-email") ?? "",
    role: request.headers.get("x-role") === "hr_admin" ? "hr_admin" : "employee",
    companyId: request.headers.get("x-company-id") || null,
    employeeId: request.headers.get("x-employee-id") || null,
  };
}

export function requireHrRole(user: GatewayUser): GatewayUser {
  if (user.role !== "hr_admin") {
    throw new ApiError(403, "FORBIDDEN", "Anda tidak memiliki akses untuk tindakan ini.");
  }

  return user;
}

export function requireCompanyId(user: GatewayUser): string {
  if (!user.companyId) {
    throw new ApiError(404, "COMPANY_NOT_FOUND", "Perusahaan tidak ditemukan.");
  }

  return user.companyId;
}

function safeDecode(value: string | null): string {
  if (!value) return "";

  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
