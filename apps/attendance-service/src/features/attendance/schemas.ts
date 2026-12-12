import { z } from "zod";
import { ApiError } from "@wehadir/shared";
import { getJakartaDateString } from "@wehadir/shared";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const dateQuerySchema = z.strictObject({
  date: z
    .string()
    .regex(DATE_PATTERN, "Format tanggal tidak valid.")
    .default(getJakartaDateString()),
});

export const attendanceListQuerySchema = z.strictObject({
  date: z.string().regex(DATE_PATTERN, "Format tanggal tidak valid.").optional(),
  employeeId: z.string().trim().max(64).optional(),
  query: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(10).max(100).optional(),
});

export function parseDateString(value: string | null, field = "date"): string {
  const trimmed = (value ?? "").trim();

  if (!trimmed) return getJakartaDateString();

  if (!DATE_PATTERN.test(trimmed)) {
    throw new ApiError(400, "INVALID_DATE", "Format tanggal tidak valid.", { field });
  }

  return trimmed;
}
