import type { AuthUser } from "@/lib/auth";
import { auth } from "@/lib/auth";
import { prisma } from "@wehadir/db";
import { ApiError, jsonOk, jsonWithCookies, readJsonBody } from "@wehadir/shared";
import { recordAudit } from "@wehadir/db";
import { getClientIp, rateLimitOrThrow } from "@wehadir/shared";
import { resendVerificationSchema, verifyEmailSchema } from "./schemas";
import {
  accountInactiveError,
  authResponseError,
  verificationNotFoundError,
} from "./better-auth-errors";
import { emailFromOtpIdentifier, latestOtpVerification } from "./otp";
import { ensureCompanyForUser } from "./ensure-company";
import { getCompanyById, toAuthResponseUser } from "./contract-user";

/**
 * POST /api/auth/verify-email
 */
export async function verifyEmailService(request: Request): Promise<Response> {
  rateLimitOrThrow("auth:verify-email", getClientIp(request), { window: 60, max: 5 });

  const body = verifyEmailSchema.parse(await readJsonBody(request));

  const row = await prisma.verification.findUnique({ where: { id: body.verificationId } });

  if (!row || !emailFromOtpIdentifier(row.identifier)) {
    throw verificationNotFoundError();
  }

  if (row.expiresAt.getTime() <= Date.now()) {
    throw new ApiError(
      400,
      "CODE_EXPIRED",
      "Kode verifikasi sudah kedaluwarsa. Silakan kirim ulang kode.",
    );
  }

  const email = emailFromOtpIdentifier(row.identifier) as string;
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) throw verificationNotFoundError();
  if (!user.isActive) throw accountInactiveError();

  const ip = getClientIp(request);
  const ensured = await ensureCompanyForUser(user.id, ip);

  if (!ensured) {
    throw new ApiError(
      400,
      "VERIFICATION_NOT_FOUND",
      "Data pendaftaran tidak ditemukan. Silakan daftar ulang.",
    );
  }

  const authResponse = (await auth.api.verifyEmailOTP({
    body: { email, otp: body.code },
    asResponse: true,
  })) as Response;

  if (!authResponse.ok) {
    const failure = await authResponseError(authResponse);

    if (failure?.code === "OTP_EXPIRED") {
      throw new ApiError(
        400,
        "CODE_EXPIRED",
        "Kode verifikasi sudah kedaluwarsa. Silakan kirim ulang kode.",
      );
    }

    throw new ApiError(400, "INVALID_CODE", "Kode verifikasi salah. Periksa kembali email Anda.");
  }

  const { user: verifiedUser } = (await authResponse.json()) as { user: AuthUser };
  const company = await getCompanyById(verifiedUser.companyId);

  await recordAudit({
    actorUserId: user.id,
    action: "auth.verify_email",
    entityType: "user",
    entityId: user.id,
    ip,
  });

  return jsonWithCookies({ user: toAuthResponseUser(verifiedUser, company) }, authResponse);
}

/**
 * POST /api/auth/resend-verification
 */
export async function resendVerificationService(request: Request): Promise<Response> {
  rateLimitOrThrow("auth:resend-verification", getClientIp(request), { window: 60, max: 3 });

  const body = resendVerificationSchema.parse(await readJsonBody(request));

  const row = await prisma.verification.findUnique({ where: { id: body.verificationId } });
  const email = row ? emailFromOtpIdentifier(row.identifier) : null;

  if (!row || !email) throw verificationNotFoundError();

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, isActive: true },
  });

  if (!user) throw verificationNotFoundError();
  if (!user.isActive) throw accountInactiveError();

  await auth.api.sendVerificationOTP({ body: { email, type: "email-verification" } });

  const fresh = await latestOtpVerification(email);

  if (!fresh) {
    throw new ApiError(
      500,
      "INTERNAL_SERVER_ERROR",
      "Gagal menyiapkan verifikasi email. Silakan coba lagi.",
    );
  }

  await recordAudit({
    actorUserId: user.id,
    action: "auth.otp_resent",
    entityType: "user",
    entityId: user.id,
    ip: getClientIp(request),
  });

  return jsonOk({
    verificationId: fresh.id,
    email,
    expiresAt: fresh.expiresAt.toISOString(),
  });
}
