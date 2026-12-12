import { z } from "zod";
import { ApiError } from "@wehadir/shared";
import { getJakartaDateString } from "@wehadir/shared";

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export const createCorrectionSchema = z.strictObject({
  /** YYYY-MM-DD di Asia/Jakarta */
  workDate: z.string().regex(DATE_PATTERN, "Format tanggal tidak valid."),
  time: z.string().regex(TIME_PATTERN, "Format waktu tidak valid."),
  type: z.enum(["clock_in", "clock_out"]),
  reason: z
    .string()
    .trim()
    .min(10, "Alasan minimal 10 karakter.")
    .max(300, "Alasan maksimal 300 karakter."),
});

export const correctionsQuerySchema = z.strictObject({
  status: z.enum(["pending", "approved", "rejected", "all"]).default("all"),
});

export function assertCalendarDate(value: string, field: string): void {
  const date = new Date(`${value}T00:00:00.000Z`);

  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new ApiError(400, "INVALID_DATE", "Format tanggal tidak valid.", { field });
  }
}

export function todayJakarta(): string {
  return getJakartaDateString();
}

export const decideSchema = z.strictObject({
  status: z.enum(["approved", "rejected"]),
});
