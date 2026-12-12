import { z } from "zod";

export const provisionUserSchema = z.object({
  email: z.email("Format email tidak valid.").trim().min(1).max(255),
  name: z.string().trim().min(2, "Nama lengkap minimal 2 karakter.").max(120),
  employeeId: z.string().trim().min(1, "employeeId wajib diisi."),
  companyId: z.string().trim().min(1, "companyId wajib diisi."),
  companyName: z.string().trim().min(1, "Nama perusahaan wajib diisi.").max(120),
  isActive: z.boolean().optional(),
});

export const internalUserUpdateSchema = z
  .object({
    name: z.string().trim().min(2, "Nama lengkap minimal 2 karakter.").max(120).optional(),
    email: z.email("Format email tidak valid.").trim().max(255).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((values) => Object.values(values).some((value) => value !== undefined), {
    message: "Minimal satu field yang diubah.",
  });
