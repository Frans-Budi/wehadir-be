import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required (svc_auth user)"),
  BETTER_AUTH_SECRET: z.string().min(16, "BETTER_AUTH_SECRET must be at least 16 characters"),
  BETTER_AUTH_URL: z.string().min(1).default("http://localhost:4001"),
  FRONTEND_ORIGIN: z.string().min(1).default("http://localhost:3000"),

  HR_SERVICE_URL: z.string().min(1).default("http://localhost:4002"),

  BREVO_API_KEY: z.string().optional(),
  MAIL_FROM: z.string().optional(),

  INTERNAL_API_TOKEN: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("[env] invalid environment:", z.treeifyError(parsed.error));
  throw new Error("Invalid environment variables — check apps/auth-service/.env");
}

export const env = parsed.data;
