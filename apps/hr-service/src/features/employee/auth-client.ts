import { env } from "@/lib/env";
import { ApiError } from "@wehadir/shared";

interface InternalFetchInit {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
}

async function authInternalFetch(path: string, init: InternalFetchInit): Promise<Response> {
  const token = env.INTERNAL_API_TOKEN;

  if (!token) {
    throw new Error("INTERNAL_API_TOKEN is required for hr-service internal calls");
  }

  const response = await fetch(`${env.AUTH_SERVICE_URL}${path}`, {
    method: init.method,
    headers: {
      "content-type": "application/json",
      "x-internal-token": token,
    },
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  });

  if (!response.ok) {
    let envelope: {
      error?: { code?: unknown; message?: unknown; details?: unknown };
    } = {};

    try {
      envelope = (await response.json()) as typeof envelope;
    } catch {}

    const error = envelope.error ?? {};

    throw new ApiError(
      response.status,
      typeof error.code === "string" ? error.code : "INTERNAL_SERVER_ERROR",
      typeof error.message === "string" ? error.message : "Panggilan ke auth-service gagal.",
      typeof error.details === "object" && error.details !== null
        ? (error.details as Record<string, unknown>)
        : undefined,
    );
  }

  return response;
}

export async function authUserExists(email: string): Promise<boolean> {
  const response = await authInternalFetch(
    `/api/internal/users/exists?email=${encodeURIComponent(email)}`,
    { method: "GET" },
  );
  const body = (await response.json()) as { exists: boolean };

  return body.exists;
}

export async function authUserByEmployeeId(employeeId: string): Promise<string | null> {
  const response = await authInternalFetch(`/api/internal/users/by-employee/${employeeId}`, {
    method: "GET",
  });
  const body = (await response.json()) as { userId: string | null };

  return body.userId ?? null;
}

export async function authProvisionUser(input: {
  email: string;
  name: string;
  employeeId: string;
  companyId: string;
  companyName: string;
  isActive: boolean;
}): Promise<{ userId: string }> {
  const response = await authInternalFetch("/api/internal/users/provision", {
    method: "POST",
    body: input,
  });
  return (await response.json()) as { userId: string };
}

export async function authUpdateUser(
  userId: string,
  input: { name?: string; email?: string; isActive?: boolean },
): Promise<void> {
  await authInternalFetch(`/api/internal/users/${userId}`, {
    method: "PATCH",
    body: input,
  });
}

export async function authDeleteUser(userId: string): Promise<void> {
  try {
    await authInternalFetch(`/api/internal/users/${userId}`, { method: "DELETE" });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return;
    throw error;
  }
}
