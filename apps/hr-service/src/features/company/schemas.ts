import { z } from "zod";
import { LATE_TOLERANCE_MAX_MINUTES, WORK_TIME_PATTERN } from "@wehadir/shared";

export const updateCompanySchema = z
  .strictObject({
    name: z
      .string()
      .trim()
      .min(2, "Nama perusahaan minimal 2 karakter.")
      .max(120, "Nama perusahaan maksimal 120 karakter.")
      .optional(),
    address: z.string().trim().max(400, "Alamat maksimal 400 karakter.").optional(),
    workStartTime: z.string().regex(WORK_TIME_PATTERN, "Jam masuk tidak valid.").optional(),
    workEndTime: z.string().regex(WORK_TIME_PATTERN, "Jam keluar tidak valid.").optional(),
    lateToleranceMinutes: z
      .number()
      .int("Toleransi harus berupa bilangan bulat.")
      .min(0, `Isi 0–${LATE_TOLERANCE_MAX_MINUTES} menit.`)
      .max(LATE_TOLERANCE_MAX_MINUTES, `Isi 0–${LATE_TOLERANCE_MAX_MINUTES} menit.`)
      .nullable()
      .optional(),
  })
  .refine((values) => Object.values(values).some((value) => value !== undefined), {
    message: "Minimal satu field yang diubah.",
  });

export const ensureCompanySchema = z.strictObject({
  companyName: z.string().trim().min(1, "Nama perusahaan wajib diisi.").max(120),
  companyAddress: z.string().trim().max(240, "Alamat maksimal 240 karakter.").optional(),
});
