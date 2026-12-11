import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { emailOTP } from "better-auth/plugins";
import { env } from "./env";
import { sendOtpEmail } from "./mail/brevo";
import { prisma } from "./prisma";

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: [env.FRONTEND_ORIGIN],
  database: prismaAdapter(prisma, {
    provider: "mysql",
  }),

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    autoSignIn: false,
  },

  emailVerification: {
    autoSignInAfterVerification: true,
  },

  user: {
    additionalFields: {
      role: {
        type: "string" as const,
        defaultValue: "employee",
        input: false,
      },
      companyId: { type: "string" as const, input: false },
      employeeId: { type: "string" as const, input: false },
      isActive: {
        type: "boolean" as const,
        defaultValue: true,
        input: false,
      },
    },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh expiry daily
  },

  rateLimit: {
    enabled: true,
    window: 60,
    max: 30,
  },

  plugins: [
    emailOTP({
      overrideDefaultEmailVerification: true,
      otpLength: 4,
      expiresIn: 600, // 10 minutes
      async sendVerificationOTP({ email, otp, type }) {
        void sendOtpEmail({ email, otp, type }).catch((error) => {
          console.error("[mail] failed to send OTP:", error);
        });
      },
    }),
  ],
});

export type AuthSession = Awaited<ReturnType<typeof auth.api.getSession>>;
export type AuthUser = NonNullable<AuthSession>["user"];

export async function markOwnerRole(userId: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { role: "hr_admin" },
  });
}
