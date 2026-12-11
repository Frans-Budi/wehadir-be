import { prisma } from "@/lib/prisma";

/**
 * OTP lookup helpers.
 */

export const OTP_IDENTIFIER_PREFIX = "email-verification-otp-";

export function otpIdentifierFor(email: string): string {
  return `${OTP_IDENTIFIER_PREFIX}${email}`;
}

export function emailFromOtpIdentifier(identifier: string): string | null {
  if (!identifier.startsWith(OTP_IDENTIFIER_PREFIX)) return null;

  const email = identifier.slice(OTP_IDENTIFIER_PREFIX.length).toLowerCase();

  return email.includes("@") ? email : null;
}

export async function latestOtpVerification(email: string) {
  return prisma.verification.findFirst({
    where: { identifier: otpIdentifierFor(email) },
    orderBy: { createdAt: "desc" },
  });
}
