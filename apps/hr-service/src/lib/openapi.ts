import {
  OpenAPIRegistry,
  OpenApiGeneratorV3,
  extendZodWithOpenApi,
} from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

import { updateCompanySchema } from "@/features/company/schemas";
import { employeeSchema } from "@/features/employee/schemas";

extendZodWithOpenApi(z);

const registry = new OpenAPIRegistry();

/* ------------------------------------------------------------------ */
/* Reusable building blocks                                             */
/* ------------------------------------------------------------------ */

export const CompanyContractSchema = registry.register(
  "Company",
  z
    .object({
      id: z.string().openapi({ description: "ID perusahaan (UUID)." }),
      name: z.string().openapi({ example: "PT Nusantara Digital" }),
      address: z.string().nullable(),
      workStartTime: z.string().openapi({ description: '"HH:mm" Asia/Jakarta.' }),
      workEndTime: z
        .string()
        .openapi({ description: '"HH:mm" Asia/Jakarta; harus setelah workStartTime.' }),
      lateToleranceMinutes: z
        .number()
        .int()
        .nullable()
        .openapi({ description: "Toleransi telat dalam menit; null = tanpa toleransi." }),
      createdAt: z.iso.datetime(),
    })
    .openapi({ description: "Kontrak settings perusahaan." }),
);

export const EmployeeContractSchema = registry.register(
  "Employee",
  z
    .object({
      id: z.string().openapi({ description: "ID karyawan (UUID)." }),
      companyId: z.string(),
      fullName: z.string().openapi({ example: "Budi Santoso" }),
      email: z.email().openapi({ example: "budi@wehadir.test" }),
      status: z.enum(["active", "inactive"]).openapi({
        description: "inactive = tidak bisa login, riwayat tetap ada.",
      }),
      createdAt: z.iso.datetime(),
      updatedAt: z.iso.datetime(),
    })
    .openapi({ description: "Kontrak data karyawan (master data HR)." }),
);

export const EmployeesResponseSchema = z
  .object({
    items: z.array(EmployeeContractSchema),
    page: z.number().int(),
    pageSize: z.number().int(),
    total: z.number().int(),
    totalPages: z.number().int(),
    summary: z.object({
      total: z.number().int().openapi({ description: "Total karyawan perusahaan." }),
      active: z.number().int(),
      inactive: z.number().int(),
    }),
  })
  .openapi({ description: "Daftar karyawan + rollup per status." });

const ErrorSchema = z
  .object({
    error: z.object({
      code: z.string().openapi({ example: "VALIDATION_ERROR" }),
      message: z.string().openapi({ example: "Data yang dikirim tidak valid." }),
      details: z.record(z.string(), z.unknown()).optional(),
    }),
  })
  .openapi({ title: "Error" });

const jsonContent = (schema: z.ZodType, description = "Sukses") => ({
  content: { "application/json": { schema } },
  description,
});

const errorResponses = {
  "400": {
    ...jsonContent(ErrorSchema),
    description: "Data tidak valid (VALIDATION_ERROR / INVALID_BODY).",
  },
  "401": {
    ...jsonContent(ErrorSchema),
    description: "Tidak terautentikasi (UNAUTHENTICATED).",
  },
  "403": {
    ...jsonContent(ErrorSchema),
    description: "Ditolak (FORBIDDEN — bukan HR / akun nonaktif).",
  },
  "404": {
    ...jsonContent(ErrorSchema),
    description: "Tidak ditemukan (EMPLOYEE_NOT_FOUND / COMPANY_NOT_FOUND).",
  },
  "409": {
    ...jsonContent(ErrorSchema),
    description: "Konflik (EMPLOYEE_EMAIL_EXISTS — email karyawan sudah terdaftar).",
  },
};

// hr-service tidak pernah melihat sesi: gateway memverifikasi cookie dan
// meneruskan identitas lewat header context (D14). Kontraknya tetap
// didokumentasikan sebagai cookie sesi di sisi gateway.
registry.registerComponent("securitySchemes", "sessionCookie", {
  type: "apiKey",
  in: "cookie",
  name: "better-auth.session_token",
  description:
    "Cookie sesi Better Auth. Diverifikasi api-gateway; hr-service menerima context headers.",
});

registry.registerComponent("securitySchemes", "internalToken", {
  type: "apiKey",
  in: "header",
  name: "x-internal-token",
  description: "Shared secret antar aplikasi (INTERNAL_API_TOKEN). Tidak untuk publik.",
});

const sessionSecurity = [{ sessionCookie: [] }];

/* ------------------------------------------------------------------ */
/* Company endpoints                                                    */
/* ------------------------------------------------------------------ */

registry.registerPath({
  method: "get",
  path: "/api/company",
  tags: ["Company"],
  summary: "Baca settings perusahaan",
  description:
    "Terbuka untuk semua user terautentikasi — karyawan butuh jam kerja untuk render window clock-in (US7).",
  security: sessionSecurity,
  responses: {
    "200": jsonContent(CompanyContractSchema),
    "401": errorResponses["401"],
    "404": errorResponses["404"],
  },
});

registry.registerPath({
  method: "patch",
  path: "/api/company",
  tags: ["Company"],
  summary: "Ubah settings perusahaan",
  description:
    "HR only. Validasi: HH:mm valid, workEndTime > workStartTime (dicek gabungan dengan nilai lama), " +
    "toleransi 0–180 menit atau null.",
  security: sessionSecurity,
  request: {
    body: { content: { "application/json": { schema: updateCompanySchema } }, required: true },
  },
  responses: {
    "200": jsonContent(CompanyContractSchema),
    "400": errorResponses["400"],
    "401": errorResponses["401"],
    "403": errorResponses["403"],
    "404": errorResponses["404"],
  },
});

/* ------------------------------------------------------------------ */
/* Employee endpoints                                                   */
/* ------------------------------------------------------------------ */

registry.registerPath({
  method: "get",
  path: "/api/employees",
  tags: ["Employees"],
  summary: "Daftar karyawan (HR)",
  description:
    "Filter `query` (nama/email berisi), `status` (active|inactive|all), `page` (10 per halaman). " +
    "Response menyertakan rollup summary perusahaan.",
  security: sessionSecurity,
  responses: {
    "200": jsonContent(EmployeesResponseSchema),
    "401": errorResponses["401"],
    "403": errorResponses["403"],
  },
});

registry.registerPath({
  method: "post",
  path: "/api/employees",
  tags: ["Employees"],
  summary: "Tambah karyawan + provisioning akun (D6)",
  description:
    "HR only. Membuat data karyawan dan otomatis provisioning login (auth-service) dengan password " +
    "sementara yang DIKIRIM VIA EMAIL — tidak pernah muncul di response. Email harus unik global.",
  security: sessionSecurity,
  request: {
    body: { content: { "application/json": { schema: employeeSchema } }, required: true },
  },
  responses: {
    "201": jsonContent(EmployeeContractSchema),
    "400": errorResponses["400"],
    "403": errorResponses["403"],
    "409": errorResponses["409"],
  },
});

registry.registerPath({
  method: "get",
  path: "/api/employees/{employeeId}",
  tags: ["Employees"],
  summary: "Detail karyawan (HR)",
  security: sessionSecurity,
  request: {
    params: z.object({
      employeeId: z.string().openapi({ description: "ID karyawan.", param: { in: "path" } }),
    }),
  },
  responses: {
    "200": jsonContent(EmployeeContractSchema),
    "401": errorResponses["401"],
    "403": errorResponses["403"],
    "404": errorResponses["404"],
  },
});

registry.registerPath({
  method: "patch",
  path: "/api/employees/{employeeId}",
  tags: ["Employees"],
  summary: "Ubah karyawan (HR)",
  description:
    "Update penuh (nama, email, status). Email disinkronkan ke login via auth-service; " +
    "status inactive = blokir login + revoke sesi (erd §5.3).",
  security: sessionSecurity,
  request: {
    params: z.object({
      employeeId: z.string().openapi({ description: "ID karyawan.", param: { in: "path" } }),
    }),
    body: { content: { "application/json": { schema: employeeSchema } }, required: true },
  },
  responses: {
    "200": jsonContent(EmployeeContractSchema),
    "400": errorResponses["400"],
    "403": errorResponses["403"],
    "404": errorResponses["404"],
    "409": errorResponses["409"],
  },
});

registry.registerPath({
  method: "delete",
  path: "/api/employees/{employeeId}",
  tags: ["Employees"],
  summary: "Hard delete karyawan (HR)",
  description:
    "Menghapus karyawan, login-nya (auth-service), dan seluruh data absensi/cuti/koreksinya. " +
    "Diorkestrasi hr-service (erd §5.3). Kembalikan snapshot karyawan yang terhapus.",
  security: sessionSecurity,
  request: {
    params: z.object({
      employeeId: z.string().openapi({ description: "ID karyawan.", param: { in: "path" } }),
    }),
  },
  responses: {
    "200": jsonContent(EmployeeContractSchema),
    "401": errorResponses["401"],
    "403": errorResponses["403"],
    "404": errorResponses["404"],
  },
});

/* ------------------------------------------------------------------ */
/* Internal (antar aplikasi)                                            */
/* ------------------------------------------------------------------ */

registry.registerPath({
  method: "post",
  path: "/api/internal/companies/ensure",
  tags: ["Internal"],
  summary: "Buat perusahaan saat verifikasi email (server-to-server)",
  description:
    "Dipanggil auth-service ketika owner memverifikasi email. Idempotensi dijaga caller " +
    "(pending_registrations.companyId). Tidak untuk publik.",
  security: [{ internalToken: [] }],
  request: {
    body: {
      content: {
        "application/json": {
          schema: z.object({
            companyName: z.string().min(1).openapi({ example: "PT Nusantara Digital" }),
            companyAddress: z.string().optional(),
          }),
        },
      },
      required: true,
    },
  },
  responses: {
    "201": jsonContent(CompanyContractSchema),
    "401": errorResponses["401"],
    "403": errorResponses["403"],
    "400": errorResponses["400"],
  },
});

registry.registerPath({
  method: "get",
  path: "/api/internal/companies/{companyId}/employees",
  tags: ["Internal"],
  summary: "Roster karyawan untuk attendance-service (server-to-server)",
  description:
    "Dipanggil attendance-service untuk nama karyawan & rollup harian (cached ≤30 s di caller). " +
    "attendance-service tidak punya grant ke tabel `employees` (single-writer, erd §1). Tidak untuk publik.",
  security: [{ internalToken: [] }],
  request: {
    params: z.object({
      companyId: z.string().openapi({ description: "ID perusahaan.", param: { in: "path" } }),
    }),
  },
  responses: {
    "200": jsonContent(
      z.object({
        items: z.array(
          z.object({
            id: z.string(),
            fullName: z.string(),
            email: z.email(),
            status: z.enum(["active", "inactive"]),
          }),
        ),
      }),
    ),
    "401": errorResponses["401"],
  },
});

/* ------------------------------------------------------------------ */
/* Document builder                                                     */
/* ------------------------------------------------------------------ */

export function generateOpenApiDocument(): object {
  return new OpenApiGeneratorV3(registry.definitions).generateDocument({
    openapi: "3.0.0",
    info: {
      version: "0.1.0",
      title: "Wehadir API — hr-service",
      description:
        "Master data perusahaan & karyawan. Semua request harus lewat api-gateway (:3001) " +
        "yang memverifikasi cookie sesi; endpoint Internal hanya untuk service lain.",
    },
    servers: [{ url: "http://localhost:3001" }, { url: "http://localhost:4002" }],
  });
}
