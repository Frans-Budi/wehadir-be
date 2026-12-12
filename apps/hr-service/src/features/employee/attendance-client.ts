import { env } from "@/lib/env";
import { ApiError } from "@wehadir/shared";

export async function attendancePurgeEmployeeRecords(employeeId: string): Promise<void> {
  const token = env.INTERNAL_API_TOKEN;

  if (!token) {
    throw new Error("INTERNAL_API_TOKEN is required for hr-service internal calls");
  }

  const response = await fetch(
    `${env.ATTENDANCE_SERVICE_URL}/api/internal/employees/${employeeId}/records`,
    { method: "DELETE", headers: { "x-internal-token": token } },
  );

  if (response.ok) return;

  let envelope: { error?: { code?: unknown; message?: unknown; details?: unknown } } = {};

  try {
    envelope = (await response.json()) as typeof envelope;
  } catch {}

  const error = envelope.error ?? {};

  throw new ApiError(
    response.status,
    typeof error.code === "string" ? error.code : "INTERNAL_SERVER_ERROR",
    typeof error.message === "string" ? error.message : "Panggilan ke attendance-service gagal.",
    typeof error.details === "object" && error.details !== null
      ? (error.details as Record<string, unknown>)
      : undefined,
  );
}
