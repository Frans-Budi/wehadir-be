import { v2 as cloudinary } from "cloudinary";
import { env } from "../env";
import type { SignedImageUrl, StorageAdapter, StoredImage } from "./types";

let configured = false;

function ensureConfigured(): void {
  if (configured) return;

  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw new Error("[storage] Cloudinary is not configured (CLOUDINARY_* variables missing)");
  }

  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  configured = true;
}

export const cloudinaryStorage: StorageAdapter = {
  async putImage(input: { buffer: Buffer; mime: string; folder: string }): Promise<StoredImage> {
    ensureConfigured();

    const dataUri = `data:${input.mime};base64,${input.buffer.toString("base64")}`;

    const result = await cloudinary.uploader.upload(dataUri, {
      type: "authenticated",
      resource_type: "image",
      folder: input.folder,
      unique_filename: true,
      use_filename: false,
      overwrite: false,
    });

    return {
      key: result.public_id,
      mime: result.format === "jpg" ? "image/jpeg" : `image/${result.format}`,
      size: result.bytes,
    };
  },

  async signedImageUrl(key: string): Promise<SignedImageUrl> {
    ensureConfigured();

    const ttl = env.PHOTO_URL_TTL_SECONDS;

    const url = cloudinary.url(key, {
      type: "authenticated",
      secure: true,
      sign_url: true,
      auth_token: {
        ttl,
      },
    });

    return {
      url,
      expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
    };
  },

  async remove(key: string): Promise<void> {
    ensureConfigured();

    try {
      await cloudinary.uploader.destroy(key, { type: "authenticated" });
    } catch (error) {
      console.error(`[storage] failed to delete object ${key}:`, error);
    }
  },
};
