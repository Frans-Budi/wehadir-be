import {
  OpenAPIRegistry,
  OpenApiGeneratorV3,
  extendZodWithOpenApi,
} from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

extendZodWithOpenApi(z);

const registry = new OpenAPIRegistry();

/* ------------------------------------------------------------------ */
/* Reusable building blocks                                             */
/* ------------------------------------------------------------------ */

export const AttendanceContractSchema = registry.register(
  "AttendanceRecord",
  z
    .object({
      id: z.string(),
      employeeId: z.string(),
      employeeName: z.string().openapi({ example: "Budi Santoso" }),
      workDate: z.string().openapi({ description: "YYYY-MM-DD di Asia/Jakarta." }),
      checkInAt: z.iso.datetime(),
      photoUrl: z.string().nullable().openapi({
        description: "URL foto clock-in bertanda tangan (TTL ≤60 s); null saat foto tidak ada.",
      }),
      photoMime: z.string(),
      photoSize: z.number().int(),
      note: z.string().nullable().optional(),
      checkOutAt: z.string().nullable().optional(),
      checkOutNote: z.string().nullable().optional(),
      checkOutPhotoUrl: z.string().nullable().optional(),
    })
    .openapi({ description: "Satu baris absensi (satu clock-in + satu clock-out per hari kerja)." }),
);

export const DailyAttendanceSummarySchema = registry.register(
  "DailyAttendanceSummary",
  z
    .object({
      date: z.string(),
      activeEmployees: z.number().int(),
      present: z.number().int(),
      late: z.number().int(),
      onLeave: z.number().int().openapi({ description: "Karyawan dengan cuti approved hari itu." }),
      pendingLeave: z.number().int(),
      notCheckedIn: z.number().int(),
    })
    .openapi({ description: "Rollup harian untuk dashboard & layanan absensi (US4)." }),
);

export const CorrectionContractSchema = registry.register(
  "AttendanceCorrection",
  z
    .object({
      id: z.string(),
      employeeId: z.string(),
      employeeName: z.string(),
      workDate: z.string().openapi({ description: "YYYY-MM-DD di Asia/Jakarta." }),
      time: z.string().openapi({ description: '"HH:mm" WIB yang diklaim karyawan.' }),
      type: z.enum(["clock_in", "clock_out"]),
      reason: z.string(),
      status: z.enum(["pending", "approved", "rejected"]),
      createdAt: z.iso.datetime(),
      decidedAt: z.string().nullable(),
    })
    .openapi({ description: "Pengajuan koreksi lupa absen (US6)." }),
);

export const LeaveContractSchema = registry.register(
  "LeaveRequest",
  z
    .object({
      id: z.string(),
      employeeId: z.string(),
      employeeName: z.string(),
      type: z.enum(["cuti", "izin", "sakit"]),
      durationType: z.enum(["day", "hour"]),
      status: z.enum(["pending", "approved", "rejected"]),
      startDate: z.string(),
      endDate: z.string().openapi({ description: "Rentang inklusif YYYY-MM-DD; hour = satu hari." }),
      startTime: z.string().nullable(),
      endTime: z.string().nullable(),
      reason: z.string(),
      attachmentUrl: z.string().nullable().openapi({
        description: "URL lampiran bertanda tangan (TTL ≤60 s); null bila tidak ada lampiran.",
      }),
      createdAt: z.iso.datetime(),
      decidedAt: z.string().nullable(),
    })
    .openapi({ description: "Pengajuan cuti/izin/sakit (US5)." }),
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

const jsonContent = (schema: z.ZodType, description = "Sukses") => ({
  content: { "application/json": { schema } },
  description,
});

const errorResponses = {
  "400": {
    ...jsonContent(ErrorSchema),
    description:
      "Data tidak valid (VALIDATION_ERROR, INVALID_BODY, INVALID_DATE, INVALID_DATE_RANGE, " +
      "INVALID_TIME_RANGE, INVALID_PHOTO, PHOTO_REQUIRED, PHOTO_TOO_LARGE, ATTACHMENT_TOO_LARGE, " +
      "CLOCK_IN_REQUIRED via CHECK_IN_REQUIRED, CLOCK_IN_TOO_EARLY, CLOCK_OUT_TOO_EARLY, CLOCK_OUT_TOO_LATE).",
  },
  "401": { ...jsonContent(ErrorSchema), description: "Tidak terautentikasi (UNAUTHENTICATED)." },
  "403": {
    ...jsonContent(ErrorSchema),
    description:
      "Ditolak (FORBIDDEN, EMPLOYEE_INACTIVE, EMPLOYEE_PROFILE_MISSING — akun tanpa link karyawan).",
  },
  "404": {
    ...jsonContent(ErrorSchema),
    description: "Tidak ditemukan (ATTENDANCE_NOT_FOUND, LEAVE_NOT_FOUND, CORRECTION_NOT_FOUND, PHOTO_NOT_FOUND, EMPLOYEE_NOT_FOUND).",
  },
  "409": {
    ...jsonContent(ErrorSchema),
    description:
      "Konflik (ATTENDANCE_ALREADY_EXISTS, CHECK_OUT_ALREADY_EXISTS, CORRECTION_ALREADY_EXISTS, " +
      "CORRECTION_ALREADY_DECIDED, LEAVE_OVERLAPS, LEAVE_ALREADY_DECIDED).",
  },
  "429": { ...jsonContent(ErrorSchema), description: "Rate limited (RATE_LIMITED)." },
};

// attendance-service tidak pernah melihat sesi: gateway memverifikasi cookie dan
// meneruskan identitas lewat header context (D14).
registry.registerComponent("securitySchemes", "sessionCookie", {
  type: "apiKey",
  in: "cookie",
  name: "better-auth.session_token",
  description:
    "Cookie sesi Better Auth. Diverifikasi api-gateway; attendance-service menerima context headers.",
});

registry.registerComponent("securitySchemes", "internalToken", {
  type: "apiKey",
  in: "header",
  name: "x-internal-token",
  description: "Shared secret antar aplikasi (INTERNAL_API_TOKEN). Tidak untuk publik.",
});

const sessionSecurity = [{ sessionCookie: [] }];

const dateParams = (required = false) => ({
  query: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).openapi({
      description: "YYYY-MM-DD Asia/Jakarta. Default: hari ini.",
      required: [required ? "date" : ""].filter(Boolean) as string[],
    }),
  }),
});

/* ------------------------------------------------------------------ */
/* Clock in/out (US3)                                                   */
/* ------------------------------------------------------------------ */

const clockRequestBody = {
  content: {
    "multipart/form-data": {
      schema: z.object({
        photo: z.string().openapi({ format: "binary", description: "JPG/PNG maksimal 5 MB." }),
        note: z.string().optional().openapi({ description: "Keterangan opsional (≤300 karakter)." }),
      }),
    },
  },
  required: true,
};

registry.registerPath({
  method: "post",
  path: "/api/attendance/check-in",
  tags: ["Attendance"],
  summary: "Clock in (karyawan)",
  description:
    "Foto wajib (JPG/PNG ≤5 MiB, metadata dibuang), note opsional. Waktu server yang sah; " +
    "work_date diturunkan di Asia/Jakarta. Jendela: 60 menit sebelum jam masuk. " +
    "Satu baris per hari kerja — duplikat 409.",
  security: sessionSecurity,
  request: { body: clockRequestBody },
  responses: {
    "201": jsonContent(AttendanceContractSchema),
    "400": errorResponses["400"],
    "401": errorResponses["401"],
    "403": errorResponses["403"],
    "409": errorResponses["409"],
    "429": errorResponses["429"],
  },
});

registry.registerPath({
  method: "post",
  path: "/api/attendance/check-out",
  tags: ["Attendance"],
  summary: "Clock out (karyawan)",
  description:
    "Melengkapi baris clock-in hari yang sama (bukan duplikat). Jendela: dari jam keluar s.d. +60 menit; " +
    "lewat batas → ajukan Lupa Absen.",
  security: sessionSecurity,
  request: { body: clockRequestBody },
  responses: {
    "200": jsonContent(AttendanceContractSchema),
    "400": errorResponses["400"],
    "401": errorResponses["401"],
    "403": errorResponses["403"],
    "409": errorResponses["409"],
    "429": errorResponses["429"],
  },
});

registry.registerPath({
  method: "get",
  path: "/api/attendance/me",
  tags: ["Attendance"],
  summary: "Absensi karyawan pada satu tanggal (karyawan)",
  security: sessionSecurity,
  request: dateParams(),
  responses: {
    "200": jsonContent(AttendanceContractSchema.nullable(), "Catatan hari itu, atau null."),
    "400": errorResponses["400"],
    "401": errorResponses["401"],
    "403": errorResponses["403"],
  },
});

registry.registerPath({
  method: "get",
  path: "/api/attendance/history",
  tags: ["Attendance"],
  summary: "Riwayat absensi karyawan sendiri",
  security: sessionSecurity,
  responses: {
    "200": jsonContent(z.object({ items: z.array(AttendanceContractSchema) })),
    "401": errorResponses["401"],
    "403": errorResponses["403"],
  },
});

/* ------------------------------------------------------------------ */
/* HR review (US4)                                                      */
/* ------------------------------------------------------------------ */

registry.registerPath({
  method: "get",
  path: "/api/attendance",
  tags: ["Attendance"],
  summary: "Daftar absensi harian (HR)",
  description:
    "Filter `date` (default semua), `employeeId`, `query` (nama berisi), `page` (10 per halaman). " +
    "Summary: total catatan perusahaan + hari ini.",
  security: sessionSecurity,
  request: {
    query: z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      employeeId: z.string().optional(),
      query: z.string().optional(),
      page: z.coerce.number().int().min(1).optional(),
    }),
  },
  responses: {
    "200": jsonContent(
      z.object({
        items: z.array(AttendanceContractSchema),
        page: z.number().int(),
        pageSize: z.number().int(),
        total: z.number().int(),
        totalPages: z.number().int(),
        summary: z.object({ total: z.number().int(), today: z.number().int() }),
      }),
    ),
    "401": errorResponses["401"],
    "403": errorResponses["403"],
  },
});

registry.registerPath({
  method: "get",
  path: "/api/attendance/daily-summary",
  tags: ["Attendance"],
  summary: "Rollup harian (HR)",
  security: sessionSecurity,
  request: dateParams(),
  responses: {
    "200": jsonContent(DailyAttendanceSummarySchema),
    "400": errorResponses["400"],
    "401": errorResponses["401"],
    "403": errorResponses["403"],
  },
});

registry.registerPath({
  method: "get",
  path: "/api/attendance/{attendanceId}",
  tags: ["Attendance"],
  summary: "Detail absensi",
  description: "HR = satu perusahaan; karyawan = miliknya sendiri. Akses lintas perusahaan → 404.",
  security: sessionSecurity,
  request: {
    params: z.object({
      attendanceId: z.string().openapi({ param: { in: "path" }, description: "ID absensi." }),
    }),
  },
  responses: {
    "200": jsonContent(AttendanceContractSchema),
    "401": errorResponses["401"],
    "403": errorResponses["403"],
    "404": errorResponses["404"],
  },
});

registry.registerPath({
  method: "get",
  path: "/api/attendance/{attendanceId}/photo-url",
  tags: ["Attendance"],
  summary: "URL foto bertanda tangan",
  description:
    "Default foto clock-in; `?clock=check_out` untuk foto clock-out. Tanpa foto → 404. " +
    "URL ditandatangani dengan API secret dan tidak kedaluwarsa (foto tetap privat; " +
    "expiresAt indikatif). Kedaluwarsa eksak ≤60 s butuh fitur premium auth-token Cloudinary.",
  security: sessionSecurity,
  request: {
    params: z.object({
      attendanceId: z.string().openapi({ param: { in: "path" } }),
    }),
    query: z.object({ clock: z.enum(["check_in", "check_out"]).optional() }),
  },
  responses: {
    "200": jsonContent(
      z.object({ url: z.string(), expiresAt: z.iso.datetime() }),
      "URL bertanda tangan beserta kedaluwarsanya.",
    ),
    "401": errorResponses["401"],
    "403": errorResponses["403"],
    "404": errorResponses["404"],
  },
});

/* ------------------------------------------------------------------ */
/* Corrections (US6)                                                    */
/* ------------------------------------------------------------------ */

registry.registerPath({
  method: "post",
  path: "/api/attendance/corrections",
  tags: ["Corrections"],
  summary: "Ajukan koreksi lupa absen (karyawan)",
  description:
    "Hanya hari ini atau masa lalu. Satu pengajuan pending per (karyawan, tanggal, tipe) → duplikat 409.",
  security: sessionSecurity,
  request: {
    body: {
      content: {
        "application/json": {
          schema: z.object({
            workDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
            type: z.enum(["clock_in", "clock_out"]),
            reason: z.string().min(10).max(300),
          }),
        },
      },
      required: true,
    },
  },
  responses: {
    "201": jsonContent(CorrectionContractSchema),
    "400": errorResponses["400"],
    "401": errorResponses["401"],
    "403": errorResponses["403"],
    "409": errorResponses["409"],
    "429": errorResponses["429"],
  },
});

registry.registerPath({
  method: "get",
  path: "/api/attendance/corrections/me",
  tags: ["Corrections"],
  summary: "Koreksi milik karyawan sendiri",
  security: sessionSecurity,
  responses: {
    "200": jsonContent(z.object({ items: z.array(CorrectionContractSchema) })),
    "401": errorResponses["401"],
    "403": errorResponses["403"],
  },
});

registry.registerPath({
  method: "get",
  path: "/api/attendance/corrections",
  tags: ["Corrections"],
  summary: "Antrean koreksi (HR)",
  description: "Filter `status` (default all), terbaru dulu.",
  security: sessionSecurity,
  request: {
    query: z.object({ status: z.enum(["pending", "approved", "rejected", "all"]).optional() }),
  },
  responses: {
    "200": jsonContent(z.object({ items: z.array(CorrectionContractSchema) })),
    "401": errorResponses["401"],
    "403": errorResponses["403"],
  },
});

registry.registerPath({
  method: "patch",
  path: "/api/attendance/corrections/{correctionId}",
  tags: ["Corrections"],
  summary: "Putuskan koreksi (HR)",
  description: "Hanya pending yang dapat diputuskan; keputusan tercatat (demo tidak memutasi absensi).",
  security: sessionSecurity,
  request: {
    params: z.object({
      correctionId: z.string().openapi({ param: { in: "path" } }),
    }),
    body: {
      content: { "application/json": { schema: z.object({ status: z.enum(["approved", "rejected"]) }) } },
      required: true,
    },
  },
  responses: {
    "200": jsonContent(CorrectionContractSchema),
    "400": errorResponses["400"],
    "401": errorResponses["401"],
    "403": errorResponses["403"],
    "404": errorResponses["404"],
    "409": errorResponses["409"],
  },
});

/* ------------------------------------------------------------------ */
/* Leaves (US5)                                                         */
/* ------------------------------------------------------------------ */

registry.registerPath({
  method: "get",
  path: "/api/leaves",
  tags: ["Leaves"],
  summary: "Daftar cuti (role-scoped)",
  description: "Karyawan = miliknya; HR = seluruh perusahaan. Filter `status`, `page` (10/halaman).",
  security: sessionSecurity,
  request: {
    query: z.object({
      status: z.enum(["pending", "approved", "rejected", "all"]).optional(),
      page: z.coerce.number().int().min(1).optional(),
    }),
  },
  responses: {
    "200": jsonContent(
      z.object({
        items: z.array(LeaveContractSchema),
        page: z.number().int(),
        pageSize: z.number().int(),
        total: z.number().int(),
        totalPages: z.number().int(),
        summary: z.object({ pending: z.number().int(), approved: z.number().int(), rejected: z.number().int() }),
      }),
    ),
    "401": errorResponses["401"],
    "403": errorResponses["403"],
  },
});

registry.registerPath({
  method: "post",
  path: "/api/leaves",
  tags: ["Leaves"],
  summary: "Ajukan cuti/izin/sakit (karyawan)",
  description:
    "Full-day (rentang inklusif) atau hourly (satu tanggal + rentang waktu). Alasan 10–300 karakter, " +
    "lampiran data URL JPG/PNG ≤5 MB opsional. Tanggal lewat 400; tumpang tindih pending/approved 409.",
  security: sessionSecurity,
  request: {
    body: {
      content: {
        "application/json": {
          schema: z.object({
            type: z.enum(["cuti", "izin", "sakit"]),
            durationType: z.enum(["day", "hour"]).optional(),
            startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
            startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
            endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
            reason: z.string().min(10).max(300),
            attachmentUrl: z.string().nullable().optional(),
          }),
        },
      },
      required: true,
    },
  },
  responses: {
    "201": jsonContent(LeaveContractSchema),
    "400": errorResponses["400"],
    "401": errorResponses["401"],
    "403": errorResponses["403"],
    "409": errorResponses["409"],
    "429": errorResponses["429"],
  },
});

registry.registerPath({
  method: "get",
  path: "/api/leaves/{leaveId}",
  tags: ["Leaves"],
  summary: "Detail pengajuan cuti",
  security: sessionSecurity,
  request: {
    params: z.object({ leaveId: z.string().openapi({ param: { in: "path" } }) }),
  },
  responses: {
    "200": jsonContent(LeaveContractSchema),
    "401": errorResponses["401"],
    "403": errorResponses["403"],
    "404": errorResponses["404"],
  },
});

registry.registerPath({
  method: "patch",
  path: "/api/leaves/{leaveId}",
  tags: ["Leaves"],
  summary: "Putuskan pengajuan cuti (HR)",
  description: "Hanya pending yang dapat diputuskan; mencatat decidedAt/decidedBy.",
  security: sessionSecurity,
  request: {
    params: z.object({ leaveId: z.string().openapi({ param: { in: "path" } }) }),
    body: {
      content: { "application/json": { schema: z.object({ status: z.enum(["approved", "rejected"]) }) } },
      required: true,
    },
  },
  responses: {
    "200": jsonContent(LeaveContractSchema),
    "400": errorResponses["400"],
    "401": errorResponses["401"],
    "403": errorResponses["403"],
    "404": errorResponses["404"],
    "409": errorResponses["409"],
  },
});

/* ------------------------------------------------------------------ */
/* Internal (antar aplikasi)                                            */
/* ------------------------------------------------------------------ */

registry.registerPath({
  method: "delete",
  path: "/api/internal/employees/{employeeId}/records",
  tags: ["Internal"],
  summary: "Purge data karyawan (hr-service hard delete)",
  description:
    "Dipanggil hr-service saat hard delete karyawan (erd §5.3): menghapus koreksi, cuti, dan absensi; " +
    "objek foto Cloudinary dihapus best-effort. Tidak untuk publik.",
  security: [{ internalToken: [] }],
  request: {
    params: z.object({ employeeId: z.string().openapi({ param: { in: "path" } }) }),
  },
  responses: {
    "200": jsonContent(
      z.object({
        employeeId: z.string(),
        deleted: z.object({
          corrections: z.number().int(),
          leaves: z.number().int(),
          attendance: z.number().int(),
        }),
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
      title: "Wehadir API — attendance-service",
      description:
        "Absensi (clock in/out + foto), review harian HR, koreksi lupa absen, dan cuti/izin/sakit. " +
        "Semua request harus lewat api-gateway (:3001) yang memverifikasi cookie sesi; " +
        "endpoint Internal hanya untuk service lain.",
    },
    servers: [{ url: "http://localhost:3001" }, { url: "http://localhost:4003" }],
  });
}
