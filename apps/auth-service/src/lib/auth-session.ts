import { headers } from "next/headers";
import { auth } from "./auth";
import { ApiError } from "@wehadir/shared";

export type Role = "employee" | "hr_admin";

export interface ContractAuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  employeeId: string | null;
  companyId: string | null;
  companyName: string | null;
}

export interface AuthUserLike {
  id: string;
  name: string;
  email: string;
  role: string;
  employeeId?: string | null;
  companyId?: string | null;
}

export function toContractAuthUser(
  user: AuthUserLike,
  company?: { id: string; name: string } | null,
): ContractAuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: (user.role === "hr_admin" ? "hr_admin" : "employee") as Role,
    employeeId: user.employeeId ?? null,
    companyId: user.companyId ?? null,
    companyName: company?.name ?? null,
  };
}

export async function getAuthSession(request?: Request) {
  if (request) {
    return auth.api.getSession({ headers: request.headers });
  }

  return auth.api.getSession({ headers: await headers() });
}

export async function requireSession(request: Request) {
  const session = await getAuthSession(request);

  if (!session || !session.user) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sesi Anda sudah berakhir. Silakan masuk kembali.");
  }

  if (!session.user.isActive) {
    throw new ApiError(
      403,
      "ACCOUNT_INACTIVE",
      "Akun ini nonaktif. Hubungi HR untuk mengaktifkan kembali.",
    );
  }

  return session;
}

export async function requireRole(request: Request, role: Role) {
  const session = await requireSession(request);

  if (session.user.role !== role) {
    throw new ApiError(403, "FORBIDDEN", "Anda tidak memiliki akses untuk tindakan ini.");
  }

  return session;
}
