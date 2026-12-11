import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  BETTER_AUTH_SECRET: z.string().min(16, "BETTER_AUTH_SECRET must be at least 16 characters"),
  BETTER_AUTH_URL: z.string().min(1).default("http://localhost:3001"),
  FRONTEND_ORIGIN: z.string().min(1).default("http://localhost:3000"),

  BREVO_API_KEY: z.string().optional(),
  MAIL_FROM: z.string().optional(),

  INTERNAL_API_TOKEN: z.string().optional(),

  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),

  PHOTO_URL_TTL_SECONDS: z.coerce.number().int().positive().max(60).default(60),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("[env] invalid environment:", z.treeifyError(parsed.error));
  throw new Error("Invalid environment variables — check .env (see .env.example)");
}

export const env = parsed.data;
