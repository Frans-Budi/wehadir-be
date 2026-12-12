import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required (svc_attendance user)"),

  HR_SERVICE_URL: z.string().min(1).default("http://localhost:4002"),

  INTERNAL_API_TOKEN: z.string().optional(),

  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  PHOTO_URL_TTL_SECONDS: z.coerce.number().int().min(1).max(60).default(60),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("[env] invalid environment:", z.treeifyError(parsed.error));
  throw new Error("Invalid environment variables — check apps/attendance-service/.env");
}

export const env = parsed.data;
