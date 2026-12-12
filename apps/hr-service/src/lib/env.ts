import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required (svc_hr user)"),

  AUTH_SERVICE_URL: z.string().min(1).default("http://localhost:4001"),
  ATTENDANCE_SERVICE_URL: z.string().min(1).default("http://localhost:4003"),

  INTERNAL_API_TOKEN: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("[env] invalid environment:", z.treeifyError(parsed.error));
  throw new Error("Invalid environment variables — check apps/hr-service/.env");
}

export const env = parsed.data;
