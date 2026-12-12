import {
  OpenAPIRegistry,
  OpenApiGeneratorV3,
  extendZodWithOpenApi,
} from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

import {
  loginSchema,
  profileSchema,
  registerSchema,
  resendVerificationSchema,
  verifyEmailSchema,
} from "@/features/auth/schemas";

extendZodWithOpenApi(z);

const registry = new OpenAPIRegistry();

/* ------------------------------------------------------------------ */
/* Reusable building blocks                                             */
/* ------------------------------------------------------------------ */

export const UserContractSchema = registry.register(
  "User",
  z
    .object({
      id: z.string().openapi({ description: "ID user (CUID)." }),
      name: z.string().openapi({ example: "Frans Budikashira" }),
      email: z.email().openapi({ example: "budi@wehadir.test" }),
      role: z.enum(["employee", "hr_admin"]).openapi({ description: "Peran user." }),
      employeeId: z.string().nullable().openapi({ description: "ID pegawai, null untuk HR." }),
      companyId: z.string().nullable(),
      companyName: z.string().nullable(),
    })
    .openapi({ description: "Bentuk user yang dijanjikan oleh kontrak API." }),
);

const ErrorSchema = z
  .object({
    error: z.object({
      code: z.string().openapi({ example: "VALIDATION_ERROR" }),
      message: z.string().openapi({ example: "Data yang dikirim tidak valid." }),
      details: z.record(z.string(), z.unknown()).optional(),
    }),
  })
  .openapi({ title: "Error" });

const VerificationChallengeSchema = z.object({
  verificationId: z.string().openapi({ description: "ID challenge verifikasi OTP." }),
  email: z.email(),
  expiresAt: z.iso.datetime().openapi({ description: "ISO timestamp kedaluwarsa OTP (10 menit)." }),
});

const jsonContent = (schema: z.ZodType, description = "Sukses") => ({
  content: { "application/json": { schema } },
  description,
});

const errorResponses = {
  "400": {
    ...jsonContent(ErrorSchema),
    description: "Data tidak valid (VALIDATION_ERROR / CODE_EXPIRED / INVALID_CODE).",
  },
  "401": {
    ...jsonContent(ErrorSchema),
    description: "Tidak terautentikasi (UNAUTHENTICATED / INVALID_CREDENTIALS).",
  },
  "403": {
    ...jsonContent(ErrorSchema),
    description: "Ditolak (EMAIL_NOT_VERIFIED / ACCOUNT_INACTIVE).",
  },
  "404": { ...jsonContent(ErrorSchema), description: "Data verifikasi tidak ditemukan." },
  "409": { ...jsonContent(ErrorSchema), description: "Email sudah terdaftar (EMAIL_EXISTS)." },
  "429": { ...jsonContent(ErrorSchema), description: "Terlalu banyak percobaan (RATE_LIMITED)." },
};

// Session Better Auth dikirim sebagai HttpOnly cookie.
registry.registerComponent("securitySchemes", "sessionCookie", {
  type: "apiKey",
  in: "cookie",
  name: "better-auth.session_token",
  description: "Cookie sesi yang di-set oleh login atau verifikasi email.",
});

registry.registerComponent("securitySchemes", "internalToken", {
  type: "apiKey",
  in: "header",
  name: "x-internal-token",
  description: "Shared secret antar aplikasi, nilai INTERNAL_API_TOKEN.",
});

const sessionSecurity = [{ sessionCookie: [] }];

/* ------------------------------------------------------------------ */
/* Auth endpoints                                                       */
/* ------------------------------------------------------------------ */

registry.registerPath({
  method: "post",
  path: "/api/auth/register",
  tags: ["Auth"],
  summary: "Registrasi user baru (admin awal) beserta perusahaan",
  description:
    "Membuat akun belum-verifikasi + PendingRegistration, lalu mengirim OTP ke email. " +
    "Response 201 tetap dikirim walau email OTP gagal terkirim; gunakan resend-verification.",
  request: {
    body: { content: { "application/json": { schema: registerSchema } }, required: true },
  },
  responses: {
    "201": jsonContent(VerificationChallengeSchema),
    "409": errorResponses["409"],
    "400": errorResponses["400"],
    "429": errorResponses["429"],
  },
});

registry.registerPath({
  method: "post",
  path: "/api/auth/verify-email",
  tags: ["Auth"],
  summary: "Verifikasi email dengan OTP",
  description:
    "Memverifikasi OTP, memastikan perusahaan pendaftaran ada, lalu membuat sesi. " +
    "Response menyertakan header Set-Cookie (sesi) — user dianggap langsung login.",
  request: {
    body: { content: { "application/json": { schema: verifyEmailSchema } }, required: true },
  },
  responses: {
    "200": {
      ...jsonContent(z.object({ user: UserContractSchema })),
      description: "User terverifikasi dan sesi dibuat (Set-Cookie).",
    },
    "400": errorResponses["400"],
    "403": errorResponses["403"],
    "404": errorResponses["404"],
    "429": errorResponses["429"],
  },
});

registry.registerPath({
  method: "post",
  path: "/api/auth/resend-verification",
  tags: ["Auth"],
  summary: "Kirim ulang OTP verifikasi",
  description: "Rotasi OTP: kode baru dikirim ke email dan challenge lama tidak berlaku.",
  request: {
    body: { content: { "application/json": { schema: resendVerificationSchema } }, required: true },
  },
  responses: {
    "200": jsonContent(VerificationChallengeSchema),
    "403": errorResponses["403"],
    "404": errorResponses["404"],
    "429": errorResponses["429"],
  },
});

registry.registerPath({
  method: "post",
  path: "/api/auth/login",
  tags: ["Auth"],
  summary: "Login dengan email dan password",
  description:
    "Sukses = Set-Cookie sesi. Akun nonaktif ditolak sebelum pengecekan kredensial; " +
    "akun belum verifikasi email mengembalikan 403 EMAIL_NOT_VERIFIED.",
  request: {
    body: { content: { "application/json": { schema: loginSchema } }, required: true },
  },
  responses: {
    "200": {
      ...jsonContent(z.object({ user: UserContractSchema })),
      description: "Login sukses (Set-Cookie sesi).",
    },
    "401": errorResponses["401"],
    "403": errorResponses["403"],
    "429": errorResponses["429"],
  },
});

registry.registerPath({
  method: "post",
  path: "/api/auth/logout",
  tags: ["Auth"],
  summary: "Logout (revoke sesi saat ini)",
  description: "Butuh cookie sesi. Membersihkan cookie di response.",
  security: sessionSecurity,
  responses: {
    "200": jsonContent(z.object({ success: z.boolean() })),
    "401": errorResponses["401"],
  },
});

registry.registerPath({
  method: "get",
  path: "/api/auth/me",
  tags: ["Auth"],
  summary: "Identitas pemilik sesi",
  description: "Butuh cookie sesi. Mengembalikan user + nama perusahaannya.",
  security: sessionSecurity,
  responses: {
    "200": jsonContent(z.object({ user: UserContractSchema })),
    "401": errorResponses["401"],
  },
});

registry.registerPath({
  method: "patch",
  path: "/api/auth/profile",
  tags: ["Auth"],
  summary: "Update nama sendiri",
  description: "Hanya field `name` yang dapat diubah. Field tak dikenal ditolak (strict).",
  security: sessionSecurity,
  request: {
    body: { content: { "application/json": { schema: profileSchema } }, required: true },
  },
  responses: {
    "200": jsonContent(z.object({ user: UserContractSchema })),
    "400": errorResponses["400"],
    "401": errorResponses["401"],
  },
});

/* ------------------------------------------------------------------ */
/* Internal (antar aplikasi)                                            */
/* ------------------------------------------------------------------ */

registry.registerPath({
  method: "post",
  path: "/api/internal/session/resolve",
  tags: ["Internal"],
  summary: "Resolusi sesi untuk aplikasi lain (server-to-server)",
  description:
    "Autentikasi ganda: header x-internal-token (shared secret) + cookie sesi user yang diteruskan. " +
    "Mengembalikan identitas user dan waktu kedaluwarsa sesi. Tidak untuk publik.",
  security: [{ internalToken: [] }, ...sessionSecurity],
  responses: {
    "200": jsonContent(
      z.object({
        user: UserContractSchema,
        session: z.object({ expiresAt: z.iso.datetime() }),
      }),
    ),
    "401": errorResponses["401"],
    "403": errorResponses["403"],
  },
});

/* ------------------------------------------------------------------ */
/* Document builder                                                     */
/* ------------------------------------------------------------------ */

export function generateOpenApiDocument(): object {
  return new OpenApiGeneratorV3(registry.definitions).generateDocument({
    openapi: "3.0.0",
    info: {
      version: "0.2.0",
      title: "Wehadir API",
      description:
        "API backend absensi WFH. Autentikasi memakai cookie sesi Better Auth " +
        "(HttpOnly) yang diterima dari login atau verify-email.",
    },
    servers: [{ url: process.env.BETTER_AUTH_URL ?? "http://localhost:3001" }],
  });
}
