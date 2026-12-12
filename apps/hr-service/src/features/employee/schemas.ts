import { z } from "zod";

export const employeeSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter.")
    .max(120, "Nama lengkap maksimal 120 karakter."),
  email: z
    .email("Format email tidak valid.")
    .trim()
    .min(1, "Email wajib diisi.")
    .max(255, "Email maksimal 255 karakter."),
  status: z.enum(["active", "inactive"]),
});

export const employeeListQuerySchema = z.object({
  query: z.string().trim().max(120).optional(),
  status: z.enum(["active", "inactive", "all"]).optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(10).max(100).optional(),
});
