import { z } from "zod";

const envSchema = z.object({
  AUTH_SERVICE_URL: z.string().min(1).default("http://localhost:4001"),
  HR_SERVICE_URL: z.string().min(1).default("http://localhost:4002"),
  ATTENDANCE_SERVICE_URL: z.string().min(1).default("http://localhost:4003"),

  INTERNAL_API_TOKEN: z.string().optional(),

  CORS_ALLOWED_ORIGINS: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("[env] invalid environment:", z.treeifyError(parsed.error));
  throw new Error("Invalid environment variables — check apps/gateway/.env");
}

export const env = parsed.data;
