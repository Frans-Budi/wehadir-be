import { env } from "@/lib/env";
import { ApiError } from "@wehadir/shared";

/**
 * Guard for /api/internal/*
 */
export function requireInternalToken(request: Request): void {
  const expected = env.INTERNAL_API_TOKEN;
  const provided = request.headers.get("x-internal-token");

  if (!expected) {
    throw new ApiError(
      403,
      "FORBIDDEN",
      "Internal API belum dikonfigurasi. Set INTERNAL_API_TOKEN terlebih dahulu.",
    );
  }

  if (provided !== expected) {
    throw new ApiError(401, "UNAUTHENTICATED", "Token internal tidak valid.");
  }
}
