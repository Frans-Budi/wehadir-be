import { z } from "zod";

const storageEnvSchema = z.object({
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  PHOTO_URL_TTL_SECONDS: z.coerce.number().int().min(1).max(60).default(60),
});

const parsed = storageEnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("[shared/env] invalid storage environment:", z.treeifyError(parsed.error));
  throw new Error("Invalid CLOUDINARY_* / PHOTO_URL_TTL_SECONDS variables");
}

export const env = parsed.data;
