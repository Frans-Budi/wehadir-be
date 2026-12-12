import { z } from "zod";
import { ApiError } from "@wehadir/shared";

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export const DATA_URL_PATTERN = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/;

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

export const createLeaveSchema = z.strictObject({
  type: z.enum(["cuti", "izin", "sakit"]),
  durationType: z.enum(["day", "hour"]).default("day"),
  startDate: z.string().regex(DATE_PATTERN, "Format tanggal tidak valid."),
  endDate: z.string().regex(DATE_PATTERN, "Format tanggal tidak valid.").optional(),
  startTime: z.string().regex(TIME_PATTERN, "Format waktu tidak valid.").optional(),
  endTime: z.string().regex(TIME_PATTERN, "Format waktu tidak valid.").optional(),
  reason: z
    .string()
    .trim()
    .min(10, "Alasan minimal 10 karakter.")
    .max(300, "Alasan maksimal 300 karakter."),
  attachmentUrl: z
    .string()
    .regex(DATA_URL_PATTERN, "Dokumen pendukung harus berupa gambar JPG/PNG.")
    .nullable()
    .optional(),
});

export const decideLeaveSchema = z.strictObject({
  status: z.enum(["approved", "rejected"]),
});

export const leavesQuerySchema = z.strictObject({
  status: z.enum(["pending", "approved", "rejected", "all"]).default("all"),
  page: z.coerce.number().int().min(1).optional(),
});

export function assertCalendarDate(value: string, field: string): void {
  const date = new Date(`${value}T00:00:00.000Z`);

  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new ApiError(400, "INVALID_DATE", "Format tanggal tidak valid.", { field });
  }
}

export function parseDataUrl(
  value: string | null | undefined,
): { buffer: Buffer; mime: string } | null {
  if (!value) return null;

  const match = DATA_URL_PATTERN.exec(value);

  if (!match) return null;

  const payload = value.slice(match[0].indexOf(",") + 1);
  const buffer = Buffer.from(payload, "base64");

  return { buffer, mime: match[1] === "png" ? "image/png" : "image/jpeg" };
}
