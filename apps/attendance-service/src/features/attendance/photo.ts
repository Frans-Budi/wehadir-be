import { ApiError, cloudinaryStorage, type SignedImageUrl } from "@wehadir/shared";

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const ALLOWED_PHOTO_MIME_TYPES = ["image/jpeg", "image/png"] as const;

export type PhotoClock = "check_in" | "check_out";

const JPEG_SIGNATURE = [0xff, 0xd8];
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function hasSignature(buffer: Buffer, signature: number[]): boolean {
  return signature.every((byte, index) => buffer[index] === byte);
}

export interface PreparedPhoto {
  buffer: Buffer;
  mime: (typeof ALLOWED_PHOTO_MIME_TYPES)[number];
  size: number;
}

export async function preparePhoto(file: unknown): Promise<PreparedPhoto> {
  if (!(file instanceof File)) {
    throw new ApiError(400, "PHOTO_REQUIRED", "Pilih foto clock in terlebih dahulu.");
  }

  if (!ALLOWED_PHOTO_MIME_TYPES.includes(file.type as (typeof ALLOWED_PHOTO_MIME_TYPES)[number])) {
    throw new ApiError(400, "INVALID_PHOTO", "Format foto harus JPG atau PNG.");
  }

  if (file.size > MAX_PHOTO_BYTES) {
    throw new ApiError(400, "PHOTO_TOO_LARGE", "Ukuran foto maksimal 5 MB.");
  }

  const buffer: Buffer = Buffer.from(await file.arrayBuffer());

  if (buffer.length === 0) {
    throw new ApiError(400, "INVALID_PHOTO", "Foto kosong.");
  }

  if (!hasSignature(buffer, JPEG_SIGNATURE) && !hasSignature(buffer, PNG_SIGNATURE)) {
    throw new ApiError(400, "INVALID_PHOTO", "File yang dikirim bukan gambar JPG/PNG yang valid.");
  }

  return { buffer, mime: file.type as PreparedPhoto["mime"], size: buffer.length };
}

const PHOTO_FOLDER_BY_CLOCK: Record<PhotoClock, string> = {
  check_in: "clock-in",
  check_out: "clock-out",
};

export async function storePhoto(input: {
  buffer: Buffer;
  mime: string;
  companyId: string;
  employeeId: string;
  clock: PhotoClock;
}): Promise<{ key: string; mime: string; size: number }> {
  const stored = await cloudinaryStorage.putImage({
    buffer: input.buffer,
    mime: input.mime,
    folder: `wehadir/${input.companyId}/${input.employeeId}/${PHOTO_FOLDER_BY_CLOCK[input.clock]}`,
  });

  return { key: stored.key, mime: input.mime, size: input.buffer.length };
}

export async function removePhotoObject(key: string): Promise<void> {
  await cloudinaryStorage.remove(key);
}

export async function signPhotoUrl(key: string | null): Promise<string | null> {
  if (!key) return null;

  const signed: SignedImageUrl = await cloudinaryStorage.signedImageUrl(key);

  return signed.url;
}
