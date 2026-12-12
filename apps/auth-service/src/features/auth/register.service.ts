import { auth } from "@/lib/auth";
import { prisma } from "@wehadir/db";
import { ApiError, jsonOk, readJsonBody } from "@wehadir/shared";
import { recordAudit } from "@wehadir/db";
import { getClientIp, rateLimitOrThrow } from "@wehadir/shared";
import { registerSchema } from "./schemas";
import { authErrorCode } from "./better-auth-errors";
import { latestOtpVerification } from "./otp";

const EMAIL_TAKEN_MESSAGE = "Email sudah terdaftar. Gunakan email lain atau masuk.";

/**
 * POST /api/auth/register
 */
export async function registerService(request: Request): Promise<Response> {
  rateLimitOrThrow("auth:register", getClientIp(request), { window: 60, max: 10 });

  const body = registerSchema.parse(await readJsonBody(request));
  const email = body.email.toLowerCase();

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });

  if (existing) {
    throw new ApiError(409, "EMAIL_EXISTS", EMAIL_TAKEN_MESSAGE, { field: "email" });
  }

  let createdUserId: string | null = null;

  try {
    const result = await auth.api.signUpEmail({
      body: { email, password: body.password, name: body.name },
    });
    createdUserId = result.user.id;

    await prisma.pendingRegistration.create({
      data: {
        userId: result.user.id,
        companyName: body.companyName,
        companyAddress: body.companyAddress ?? null,
      },
    });
  } catch (error) {
    if (createdUserId) {
      await prisma.user.delete({ where: { id: createdUserId } }).catch(() => undefined);
    }

    const code = authErrorCode(error);

    if (code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" || code === "USER_ALREADY_EXISTS") {
      throw new ApiError(409, "EMAIL_EXISTS", EMAIL_TAKEN_MESSAGE, { field: "email" });
    }

    throw error;
  }

  const verification = await latestOtpVerification(email);

  if (!verification) {
    throw new ApiError(
      500,
      "INTERNAL_SERVER_ERROR",
      "Gagal menyiapkan verifikasi email. Silakan coba lagi.",
    );
  }

  await recordAudit({
    actorUserId: createdUserId,
    action: "auth.register",
    entityType: "user",
    entityId: createdUserId,
    ip: getClientIp(request),
  });

  return jsonOk(
    {
      verificationId: verification.id,
      email,
      expiresAt: verification.expiresAt.toISOString(),
    },
    201,
  );
}
