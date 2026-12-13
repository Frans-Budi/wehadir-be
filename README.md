# Wehadir — Backend (Monorepo)

Backend API untuk absensi karyawan WFH per-perusahaan: registrasi perusahaan + verifikasi OTP, manajemen karyawan, clock in/out dengan foto, review absensi HR, cuti & izin, dan koreksi "Lupa Absen".

Microservices dalam satu monorepo, satu database MySQL shared dengan disiplin **single-writer per tabel** (ditegakkan lewat user MySQL `svc_*`). Sesi frontend memakai cookie HttpOnly — kontrak `/api/*` mengikuti repo frontend (`../absensi-wfh-frontend`, lihat [docs/frontend-integration.md](../absensi-wfh-frontend/docs/frontend-integration.md) di repo tersebut).

## Service

| Service | Port | Tanggung jawab |
|---|---|---|
| `apps/gateway` | **3001** | Satu pintu frontend — proxy `/api/**` + introspeksi sesi (cache 30 s) + CORS allowlist |
| `apps/auth-service` | 4001 | User, sesi, OTP, register/login, provisioning karyawan (D6) |
| `apps/hr-service` | 4002 | Companies, employees, undangan (write-owner: `svc_hr`) |
| `apps/attendance-service` | 4003 | Clock in/out + foto, review HR, koreksi "Lupa Absen", cuti (write-owner: `svc_attendance`) |
| `packages/db` | — | Satu schema Prisma + migrasi + seed + client (D15) |
| `packages/shared` | — | Kontrak/tipe, error envelope, helper Asia/Jakarta, adapter Cloudinary (D13) |

Stack: Next.js 16 App Router (route handlers) · Better Auth · Prisma 7 (`@prisma/adapter-mariadb`) · MySQL 8.4 (Docker Compose) · Brevo (email) · Cloudinary (foto privat) · Zod · npm workspaces.

## Menjalankan

```bash
# 1. Database — satu container MySQL, grants svc_* diinisialisasi otomatis
npm run db:up

# 2. Environment — satu .env per app (template: .env.example di root)
cp .env.example apps/auth-service/.env
cp .env.example apps/hr-service/.env
cp .env.example apps/attendance-service/.env
cp .env.example apps/gateway/.env
# lalu isi DATABASE_URL, BETTER_AUTH_SECRET, BREVO_API_KEY, CLOUDINARY_* dst. di masing-masing file

# 3. Schema + seed (dari root)
npm run db:migrate
npm run db:seed

# 4. Jalankan 4 service (4 terminal)
npm run dev:gateway      # :3001  ← frontend menunjuk ke sini
npm run dev:auth         # :4001
npm run dev:hr           # :4002
npm run dev:attendance   # :4003

# kualitas kode
npm run typecheck
npm run lint
```

Health check: `GET http://localhost:3001/api/health` → `{ status, services: { auth, hr, attendance } }`.

## Akun demo (seed)

| Peran | Email | Password |
|---|---|---|
| HR Admin | `hr@absensi.test` | `password123` |
| Karyawan | `budi@absensi.test` | `password123` |
| Karyawan | `rina@absensi.test` | `password123` |
| Karyawan nonaktif | `agus@absensi.test` | uji penolakan login (403 `ACCOUNT_INACTIVE`) |

- **OTP dev**: kode verifikasi 4 digit tidak pernah dikirim balik via API. Ambil dari email Brevo, atau di dev lokal: `npx tsx apps/auth-service/scripts/otp-dev.ts <email>`.
- **Reset data demo**: `npm run db:seed` kapan pun (mengembalikan kondisi awal).

## Dokumentasi & testing API

| Sumber | Lokasi |
|---|---|
| OpenAPI (JSON) | `:4001/api/openapi` · `:4002/api/openapi` · `:4003/api/openapi` |
| Scalar UI (interaktif) | `:4001/api/docs` · `:4002/api/docs` · `:4003/api/docs` |
| Koleksi Postman | workspace Postman — koleksi **Wehadir**; mirror di repo: `postman/wehadir.postman_collection.json` |

## Deploy

- Berjalan di VPS via **Coolify**; domain API: `https://wehadir.fransbudi.my.id` (frontend: `https://wehadir-app.fransbudi.my.id`).
- Mode produksi: `next build` + `next start` per service — bukan `next dev`.
- Env produksi yang wajib dicek (jangan biarkan default localhost): `BETTER_AUTH_URL`, `FRONTEND_ORIGIN` (isi **domain frontend** — dipakai untuk link email undangan), `CORS_ALLOWED_ORIGINS` (allowlist origin FE, dipisah koma), `INTERNAL_API_TOKEN`, `BREVO_API_KEY` + `MAIL_FROM`, `CLOUDINARY_*` (+ `CLOUDINARY_TOKEN_KEY` untuk URL foto berumut pendek), kredensial DB.

## ERD

Sumber kebenaran skema: `packages/db/prisma/schema.prisma`. Disiplin **single-writer**: tabel hanya boleh ditulis oleh service pemiliknya via user MySQL `svc_*`; satu-satunya pengecualian read-only adalah attendance-service membaca `companies` (work policy).

| Tabel | Pemilik tulis | Catatan |
|---|---|---|
| `user`, `session`, `account`, `verification` | auth-service | Bentuk mengikuti skema inti Better Auth |
| `companies`, `employees` | hr-service | Company settings & employee master |
| `attendance`, `attendance_corrections`, `leave_requests` | attendance-service | `leave_requests` pindah ke leave-service di fase 4 |
| `audit_events` | semua service (insert-only) | Append-only, tanpa update/delete |

```mermaid
erDiagram
    COMPANIES ||--o{ EMPLOYEES : "employs"
    COMPANIES ||--o{ USERS : "scopes"
    EMPLOYEES ||--o| USERS : "has login"
    EMPLOYEES ||--o{ ATTENDANCE : "clocks"
    EMPLOYEES ||--o{ LEAVE_REQUESTS : "requests"
    EMPLOYEES ||--o{ ATTENDANCE_CORRECTIONS : "corrects"
    USERS ||--o{ SESSIONS : "owns"
    USERS ||--o{ ACCOUNTS : "credentials"
    USERS ||--o{ VERIFICATIONS : "identifies"
    USERS ||--o{ AUDIT_EVENTS : "acts"

    COMPANIES {
        string id PK
        string name
        string address
        char work_start_time "HH:mm"
        char work_end_time "HH:mm"
        int late_tolerance_minutes "nullable"
        datetime created_at
        datetime updated_at
    }

    USERS {
        string id PK "Better Auth"
        string name
        string email UK
        boolean email_verified
        string image
        string role "employee|hr_admin"
        string company_id FK "nullable until verified"
        string employee_id FK "nullable; unique"
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    EMPLOYEES {
        string id PK
        string company_id FK
        string full_name
        string email
        string status "active|inactive"
        datetime created_at
        datetime updated_at
    }

    ATTENDANCE {
        string id PK
        string employee_id FK
        date work_date
        datetime check_in_at
        string check_in_note
        string check_in_photo_key
        varchar check_in_photo_mime
        int check_in_photo_size
        datetime check_out_at "nullable"
        string check_out_note "nullable"
        string check_out_photo_key "nullable"
        varchar check_out_photo_mime "nullable"
        int check_out_photo_size "nullable"
        datetime created_at
        datetime updated_at
    }

    LEAVE_REQUESTS {
        string id PK
        string employee_id FK
        string type "cuti|izin|sakit"
        string duration_type "day|hour"
        string status "pending|approved|rejected"
        date start_date
        date end_date
        char start_time "HH:mm nullable"
        char end_time "HH:mm nullable"
        varchar reason "10-300"
        string attachment_key "nullable"
        varchar attachment_mime "nullable"
        int attachment_size "nullable"
        string decided_by_user_id FK "nullable"
        datetime decided_at "nullable"
        datetime created_at
        datetime updated_at
    }

    ATTENDANCE_CORRECTIONS {
        string id PK
        string employee_id FK
        date work_date
        string type "clock_in|clock_out"
        char time "HH:mm"
        varchar reason "10-300"
        string status "pending|approved|rejected"
        string decided_by_user_id FK "nullable"
        datetime decided_at "nullable"
        datetime created_at
        datetime updated_at
    }

    SESSIONS {
        string id PK "Better Auth"
        string token UK
        string user_id FK
        datetime expires_at
        string ip_address
        string user_agent
        datetime created_at
        datetime updated_at
    }

    ACCOUNTS {
        string id PK "Better Auth"
        string user_id FK
        string provider_id "credential"
        string account_id
        string password "hash"
        datetime created_at
        datetime updated_at
    }

    VERIFICATIONS {
        string id PK "Better Auth"
        string identifier "email"
        string value "OTP"
        datetime expires_at
        datetime created_at
        datetime updated_at
    }

    AUDIT_EVENTS {
        string id PK
        string actor_user_id FK "nullable = system"
        varchar action
        varchar entity_type
        varchar entity_id
        json metadata
        varchar ip_hash
        datetime created_at
    }
```

Semua timestamp disimpan UTC; `work_date` adalah tanggal kalender `Asia/Jakarta`. Foto absensi & lampiran cuti tersimpan sebagai **Cloudinary authenticated assets** — database hanya menyimpan object key.


