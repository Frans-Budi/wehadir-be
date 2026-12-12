# ERD — Wehadir: WFH Employee Attendance (Per-Company Demo)

| | |
|---|---|
| **Related PRD** | `prd.md` v0.3 |
| **Database** | MySQL 8.4 (Docker Compose) |
| **ORM** | Prisma 7 + `@prisma/adapter-mariadb` |
| **Auth** | Better Auth (owns `user`, `session`, `account`, `verification`) |
| **Version** | v2.0 |
| **Date** | 2026-12-11 |
| **Status** | Draft for implementation; synthetic data only |
| **Supersedes** | v1.0 (archived at `archive/erd.v1.0.md`) |

> Scope: Better Auth's four core tables plus six domain tables. Attendance and leave photos live in Cloudinary as **authenticated assets**; the database stores only the object key. All timestamps are stored in UTC; `work_date` values are calendar dates in `Asia/Jakarta`.

## 1. Ownership Split

| Tables | Service owner (write) | Note |
|---|---|---|
| `user`, `session`, `account`, `verification` | **auth-service** | Shape follows Better Auth's core schema + `additionalFields` on `user`. Managed by `better-auth` (sessions, credentials, OTP). Do not hand-edit semantics; extensions go through the auth config. |
| `companies`, `employees` | **hr-service** | Company settings and the employee master. |
| `attendance`, `attendance_corrections`, `leave_requests` | **attendance-service** | `leave_requests` moves to `leave-service` in phase 4. |
| `audit_events` | **all services (insert-only)** | Each service appends its own events; no updates, no deletes. |

The database is **shared** (PRD D12 / architecture D15, single-writer): one MySQL database for all services. Write ownership is enforced by per-service MySQL users (`svc_auth`, `svc_hr`, `svc_attendance`) whose grants cover only the tables above; the documented read-only exception is attendance-service reading `companies` for the work policy. FKs across service boundaries stay in place but are `RESTRICT`, never `CASCADE` — deletion order is orchestrated by hr-service.

## 2. Diagram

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

## 3. Relationships

| Relationship | Cardinality | Foreign Key | Delete / Update Behavior | Notes |
|---|---|---|---|---|
| `companies` → `employees` | 1 company has 0..N employees | `employees.company_id` → `companies.id` | `ON DELETE RESTRICT`, `ON UPDATE CASCADE` | No company-deletion flow in the demo |
| `companies` → `user` | 1 company has 1..N users | `user.company_id` → `companies.id` | `ON DELETE RESTRICT` | `NULL` only between registration and OTP verification |
| `employees` → `user` | 1 employee has 0..1 login | `user.employee_id` → `employees.id` | `ON DELETE CASCADE` | Hard delete removes the login with the employee (contract `DELETE /api/employees/:id`) |
| `employees` → `attendance` | 1 employee has 0..N rows (one per workday) | `attendance.employee_id` → `employees.id` | `ON DELETE CASCADE` | Hard delete removes attendance; Cloudinary objects deleted best-effort |
| `employees` → `leave_requests` | 1 employee has 0..N requests | `leave_requests.employee_id` → `employees.id` | `ON DELETE CASCADE` | — |
| `employees` → `attendance_corrections` | 1 employee has 0..N corrections | `attendance_corrections.employee_id` → `employees.id` | `ON DELETE CASCADE` | — |
| `user` → `session` | 1 user has 0..N sessions | `session.user_id` → `user.id` | `ON DELETE CASCADE` | Better Auth owns revocation |
| `user` → `account` | 1 user has ≥1 credential account | `account.user_id` → `user.id` | `ON DELETE CASCADE` | `provider_id = "credential"` for email/password |
| `user` → `verification` | 1 email has 0..N verification records | — (no FK; `identifier` matches the email) | app-level | Better Auth's emailOTP plugin stores OTPs here |
| `user` → `audit_events` | 1 user has 0..N events | `audit_events.actor_user_id` → `user.id` | `ON DELETE SET NULL` | `NULL` actor = system event |

## 4. Data Dictionary

> Column names are snake_case in MySQL (Prisma `@map`). Better Auth core tables follow its official schema; `additionalFields` are plain string/boolean columns on `user`.

### 4.1 `companies`

| Column | Type | Null | Default | Constraints | Notes |
|---|---|---|---|---|---|
| `id` | `CHAR(36)` | No | — | PK | UUID (cuid/uuid generated by Prisma) |
| `name` | `VARCHAR(120)` | No | — | — | Required; editable by HR |
| `address` | `VARCHAR(400)` | Yes | `NULL` | — | Editable by HR |
| `work_start_time` | `CHAR(5)` | No | `'09:00'` | CHECK `HH:mm` | `Asia/Jakarta` wall-clock; default when a company is provisioned |
| `work_end_time` | `CHAR(5)` | No | `'17:00'` | CHECK `HH:mm`, app rule `> work_start_time` | — |
| `late_tolerance_minutes` | `INT` | Yes | `NULL` | app rule `0–180` | `NULL` = no tolerance; late = check-in after `work_start_time` + tolerance |
| `created_at` | `DATETIME(3)` | No | `now()` | — | UTC |
| `updated_at` | `DATETIME(3)` | No | `now()` | auto-update | UTC |

### 4.2 `user` (Better Auth + additionalFields)

| Column | Type | Null | Default | Constraints | Notes |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | No | — | PK | Generated by Better Auth |
| `name` | `VARCHAR(255)` | No | — | — | Display name; editable via `PATCH /api/auth/profile` |
| `email` | `VARCHAR(255)` | No | — | UNIQUE | Login identity; globally unique (Better Auth requirement) |
| `email_verified` | `BOOLEAN` | No | `false` | — | Owner accounts: `false` until OTP verification; invited employees: `true` (HR vouches for the address) |
| `image` | `TEXT` | Yes | `NULL` | — | Unused in the demo |
| `role` | `VARCHAR(16)` | No | `'employee'` | app rule: `employee` \| `hr_admin` | `additionalField`, `input: false` (server-owned) |
| `company_id` | `CHAR(36)` | Yes | `NULL` | FK → `companies.id` | `additionalField`; set at verification (owner) or invitation (employee) |
| `employee_id` | `CHAR(36)` | Yes | `NULL` | UNIQUE, FK → `employees.id` ON DELETE CASCADE | `additionalField`; links employees to their login; `NULL` for HR |
| `is_active` | `BOOLEAN` | No | `true` | — | `additionalField`; mirrors `employees.status` for employee accounts; deactivation also revokes sessions |
| `created_at` | `DATETIME(3)` | No | — | — | Better Auth |
| `updated_at` | `DATETIME(3)` | No | — | — | Better Auth |

### 4.3 `employees`

| Column | Type | Null | Default | Constraints | Notes |
|---|---|---|---|---|---|
| `id` | `CHAR(36)` | No | — | PK | UUID |
| `company_id` | `CHAR(36)` | No | — | FK → `companies.id` | Tenant scope for every read |
| `full_name` | `VARCHAR(120)` | No | — | — | Display name (also the HR-facing identifier — an `employee_code` column was considered and dropped, see D8) |
| `email` | `VARCHAR(255)` | No | — | UNIQUE (`company_id`, `email`) | HR-facing contact; for accounts the `user.email` is the canonical login |
| `status` | `ENUM('active','inactive')` | No | `'active'` | — | Deactivation blocks login; hard delete is separate |
| `created_at` | `DATETIME(3)` | No | `now()` | — | UTC |
| `updated_at` | `DATETIME(3)` | No | `now()` | auto-update | UTC |

### 4.4 `attendance`

| Column | Type | Null | Default | Constraints | Notes |
|---|---|---|---|---|---|
| `id` | `CHAR(36)` | No | — | PK | — |
| `employee_id` | `CHAR(36)` | No | — | FK → `employees.id` ON DELETE CASCADE | — |
| `work_date` | `DATE` | No | — | UNIQUE (`employee_id`, `work_date`) | Jakarta calendar date; race-safe duplicate prevention |
| `check_in_at` | `DATETIME(3)` | No | — | — | Server UTC timestamp |
| `check_in_note` | `VARCHAR(300)` | Yes | `NULL` | — | Optional employee note at clock-in |
| `check_in_photo_key` | `VARCHAR(512)` | No | — | UNIQUE | Cloudinary public id (authenticated asset); no public URL |
| `check_in_photo_mime` | `VARCHAR(64)` | No | — | — | Normalized output, expected `image/jpeg` |
| `check_in_photo_size` | `INT UNSIGNED` | No | — | — | Stored asset bytes |
| `check_out_at` | `DATETIME(3)` | Yes | `NULL` | — | Completes the same row (mock behavior) |
| `check_out_note` | `VARCHAR(300)` | Yes | `NULL` | — | — |
| `check_out_photo_key` | `VARCHAR(512)` | Yes | `NULL` | — | — |
| `check_out_photo_mime` | `VARCHAR(64)` | Yes | `NULL` | — | — |
| `check_out_photo_size` | `INT UNSIGNED` | Yes | `NULL` | — | — |
| `created_at` | `DATETIME(3)` | No | `now()` | — | UTC |
| `updated_at` | `DATETIME(3)` | No | `now()` | auto-update | UTC |

**Invariant:** `work_date` is derived from `check_in_at` using the `Asia/Jakarta` calendar date at insert time. The unique key makes the duplicate-clock race-safe (HTTP 409). Clock-out requires an existing row for today and a null `check_out_at`.

### 4.5 `leave_requests`

| Column | Type | Null | Default | Constraints | Notes |
|---|---|---|---|---|---|
| `id` | `CHAR(36)` | No | — | PK | — |
| `employee_id` | `CHAR(36)` | No | — | FK → `employees.id` ON DELETE CASCADE | — |
| `type` | `ENUM('cuti','izin','sakit')` | No | — | — | — |
| `duration_type` | `ENUM('day','hour')` | No | `'day'` | — | `hour` spans a single date |
| `status` | `ENUM('pending','approved','rejected')` | No | `'pending'` | — | Only `pending` rows can be decided |
| `start_date` | `DATE` | No | — | — | Inclusive; ≥ today (Asia/Jakarta) at creation |
| `end_date` | `DATE` | No | — | CHECK `end_date >= start_date` | Equals `start_date` when `duration_type = 'hour'` |
| `start_time` | `CHAR(5)` | Yes | `NULL` | — | `HH:mm`; required iff `duration_type = 'hour'` |
| `end_time` | `CHAR(5)` | Yes | `NULL` | — | `HH:mm`; app rule `> start_time` |
| `reason` | `VARCHAR(300)` | No | — | app rule 10–300 chars | — |
| `attachment_key` | `VARCHAR(512)` | Yes | `NULL` | — | Optional image attachment (Cloudinary authenticated asset) |
| `attachment_mime` | `VARCHAR(64)` | Yes | `NULL` | — | — |
| `attachment_size` | `INT UNSIGNED` | Yes | `NULL` | — | — |
| `decided_by_user_id` | `CHAR(36)` | Yes | `NULL` | FK → `user.id` ON DELETE SET NULL | HR admin who decided |
| `decided_at` | `DATETIME(3)` | Yes | `NULL` | — | — |
| `created_at` / `updated_at` | `DATETIME(3)` | No | `now()` | — | UTC |

**Invariant (app-enforced):** no two `pending|approved` requests for the same employee overlap on dates (`start_date ≤ other.end_date AND other.start_date ≤ end_date`).

### 4.6 `attendance_corrections`

| Column | Type | Null | Default | Constraints | Notes |
|---|---|---|---|---|---|
| `id` | `CHAR(36)` | No | — | PK | — |
| `employee_id` | `CHAR(36)` | No | — | FK → `employees.id` ON DELETE CASCADE | — |
| `work_date` | `DATE` | No | — | — | Today or earlier (Jakarta) at creation |
| `type` | `ENUM('clock_in','clock_out')` | No | — | — | Which clock was missed |
| `time` | `CHAR(5)` | No | — | CHECK `HH:mm` | Claimed wall-clock time (WIB) |
| `reason` | `VARCHAR(300)` | No | — | app rule 10–300 chars | — |
| `status` | `ENUM('pending','approved','rejected')` | No | `'pending'` | — | — |
| `decided_by_user_id` | `CHAR(36)` | Yes | `NULL` | FK → `user.id` ON DELETE SET NULL | — |
| `decided_at` | `DATETIME(3)` | Yes | `NULL` | — | — |
| `created_at` / `updated_at` | `DATETIME(3)` | No | `now()` | — | UTC |

**Invariant (app-enforced):** at most one `pending` correction per (employee, work_date, type). Decisions do not mutate attendance rows in the demo; they are recorded only.

### 4.7 `session` (Better Auth)

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | `VARCHAR(36)` | No | PK, Better Auth generated |
| `token` | `VARCHAR(255)` | No | UNIQUE; referenced by the HttpOnly signed cookie |
| `user_id` | `VARCHAR(36)` | No | FK → `user.id` ON DELETE CASCADE |
| `expires_at` | `DATETIME(3)` | No | 7 days default (configurable) |
| `ip_address` | `TEXT` | Yes | — |
| `user_agent` | `TEXT` | Yes | — |
| `created_at` / `updated_at` | `DATETIME(3)` | No | — |

### 4.8 `account` (Better Auth)

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | `VARCHAR(36)` | No | PK |
| `user_id` | `VARCHAR(36)` | No | FK → `user.id` ON DELETE CASCADE |
| `provider_id` | `VARCHAR(255)` | No | `"credential"` for email/password |
| `account_id` | `VARCHAR(255)` | No | Equals the user id for credentials |
| `password` | `TEXT` | Yes | Password hash (Better Auth hashing) |
| `access_token`, `refresh_token`, `id_token`, scopes, expiry columns | `TEXT`/`DATETIME` | Yes | OAuth columns; unused in the demo but part of the schema |
| `created_at` / `updated_at` | `DATETIME(3)` | No | — |

### 4.9 `verification` (Better Auth)

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | `VARCHAR(36)` | No | PK |
| `identifier` | `VARCHAR(255)` | No | Email the OTP was issued for |
| `value` | `TEXT` | No | OTP (hashed) / pending payload written by Better Auth |
| `expires_at` | `DATETIME(3)` | No | 600 s for email-verification OTPs |
| `created_at` / `updated_at` | `DATETIME(3)` | No | — |

### 4.10 `audit_events`

| Column | Type | Null | Default | Constraints | Notes |
|---|---|---|---|---|---|
| `id` | `CHAR(36)` | No | — | PK | — |
| `actor_user_id` | `CHAR(36)` | Yes | `NULL` | FK → `user.id` ON DELETE SET NULL | `NULL` = system |
| `action` | `VARCHAR(64)` | No | — | — | e.g. `auth.register`, `auth.verify_email`, `auth.login`, `attendance.check_in`, `attendance.check_out`, `employee.create`, `employee.update`, `employee.delete`, `leave.decide`, `correction.decide`, `photo.view` |
| `entity_type` | `VARCHAR(64)` | No | — | — | e.g. `attendance`, `employee`, `leave_request` |
| `entity_id` | `VARCHAR(64)` | Yes | `NULL` | — | String to support mixed ID formats |
| `metadata` | `JSON` | Yes | `NULL` | — | Never passwords, session tokens, or photo bytes |
| `ip_hash` | `VARCHAR(64)` | Yes | `NULL` | — | Salted hash, not a raw IP |
| `created_at` | `DATETIME(3)` | No | `now()` | — | UTC; append-only |

## 5. Enums and Invariants

### 5.1 Enums

| Name | Values | Rule |
|---|---|---|
| `user.role` | `employee`, `hr_admin` | Exactly one; `input: false` (server-owned) |
| `employees.status` | `active`, `inactive` | Deactivation ≠ delete |
| `attendance.correction type` | `clock_in`, `clock_out` | — |
| `leave_requests.type` | `cuti`, `izin`, `sakit` | — |
| `leave_requests.duration_type` | `day`, `hour` | `hour` = single date |
| Request status (both) | `pending`, `approved`, `rejected` | Only `pending` is decidable |
| Workday | `DATE` in `Asia/Jakarta` | One attendance row per employee per workday |
| Attendance mutation | — | No PATCH/DELETE route for `attendance` |
| Photo storage | — | Keys point to Cloudinary authenticated assets; no BLOBs, no public URLs |
| Audit log | — | Append-only; no update or delete route |

### 5.2 Role and Employee Link

- `role = 'employee'` requires `employee_id` (and thus `company_id`).
- `role = 'hr_admin'` keeps `employee_id = NULL`; `company_id` is set at registration verification.
- `user.employee_id` is unique → one login per employee.
- Employees without logins can exist transiently (created before invitation delivery); the invite flow provisions the account immediately after employee creation (hr-service → auth-service, D6). A provisioning failure is retried/compensated idempotently — there is no cross-service transaction.
- Between `POST /api/auth/register` and successful verification, a user row exists with `email_verified = false`, `company_id = NULL`, `role = 'hr_admin'` (pre-assigned). Unverified users cannot sign in (`requireEmailVerification`). Expired unverified registrations are harmless until a cleanup job (optional) removes them.

### 5.3 Status and Login State

- For employee accounts, `employees.status = 'inactive'` ⇒ hr-service calls auth-service, which sets `user.is_active = false` and deletes that user's sessions in one auth-service transaction; reactivation restores login eligibility but never old sessions.
- `employees.status = 'active'` ⇒ `user.is_active = true`.
- HR users are independent of employee status.
- Hard delete is orchestrated by hr-service in order: attendance-service removes corrections, leaves, and attendance rows; auth-service removes the user + sessions; hr-service removes the employee row last. FKs across service boundaries are RESTRICT (no cascade across services). Cloudinary objects are deleted best-effort after the DB commit.

### 5.4 Email Model

- `user.email` is globally unique (Better Auth) and is the login lookup.
- `employees.email` is unique per company. When an employee has a linked login, HR edits propagate `employees.email` to `user.email` via auth-service; a conflict returns 409 and hr-service rolls back its own change.
- Company registration and employee creation both reject emails that exist anywhere in `user` (global identity space). The mock's slightly looser per-company employee-email check is intentionally tightened. hr-service checks global email existence via an auth-service internal lookup (single-writer: hr-service does not read `user` directly).
- `user.email_verified` gates login for self-registered owners; invited employees are created `email_verified = true` (HR vouched, password delivered to the same address).

### 5.5 Email Verification (Registration) Model

- Registration (`POST /api/auth/register`) creates the user and triggers the emailOTP plugin: a 4-digit OTP is stored in `verification` (hashed) with a 10-minute expiry and sent via Brevo. The API returns only `{ verificationId, email, expiresAt }` (the mock's `demoCode` must never exist in real mode).
- `POST /api/auth/resend-verification` rotates the OTP for the same email.
- `POST /api/auth/verify-email` verifies the OTP, flips `email_verified`, then calls hr-service `ensureCompany(userId)` (idempotent) to create the company; auth-service then links the user (`company_id`, `role = 'hr_admin'` on the `user` table) and starts a session (auto sign-in after verification).

## 6. Indexes and Constraints

| Table | Name | Type | Columns | Purpose |
|---|---|---|---|---|
| `companies` | — | UNIQUE | — | (no natural key; PK suffices) |
| `user` | `uq_user_email` | UNIQUE | `email` | One login per email (Better Auth) |
| `user` | `uq_user_employee` | UNIQUE | `employee_id` | One login per employee; multiple NULLs allowed |
| `employees` | `uq_employee_company_email` | UNIQUE | `company_id`, `email` | Per-company contact uniqueness |
| `employees` | `idx_employee_company_status` | INDEX | `company_id`, `status` | Roster filters and summary counts |
| `attendance` | `uq_attendance_employee_date` | UNIQUE | `employee_id`, `work_date` | Race-safe duplicate prevention |
| `attendance` | `uq_attendance_photo_in` | UNIQUE | `check_in_photo_key` | One row per stored object |
| `attendance` | `idx_attendance_work_date` | INDEX | `work_date` | HR date filtering |
| `leave_requests` | `idx_leave_employee_status` | INDEX | `employee_id`, `status` | Overlap checks and status tabs |
| `leave_requests` | `idx_leave_dates` | INDEX | `start_date`, `end_date` | Range scans for summaries |
| `attendance_corrections` | `idx_correction_employee_date` | INDEX | `employee_id`, `work_date`, `type` | Pending-duplicate check |
| `attendance_corrections` | `idx_correction_status` | INDEX | `status` | HR pending queue |
| `session` | `uq_session_token` | UNIQUE | `token` | Cookie → session lookup |
| `session` | `idx_session_user` | INDEX | `user_id` | Revoke all sessions for a user |
| `session` | `idx_session_expires` | INDEX | `expires_at` | Expiry cleanup |
| `audit_events` | `idx_audit_created` | INDEX | `created_at` | Time-range review |
| `audit_events` | `idx_audit_entity` | INDEX | `entity_type`, `entity_id` | Trace one record |
| `audit_events` | `idx_audit_actor` | INDEX | `actor_user_id`, `created_at` | Actor activity |

## 7. Time Zone and Duplicate Rules

- `check_in_at` / `check_out_at` are written by the server in UTC.
- `work_date` is computed at insert time as the calendar date of `check_in_at` in `Asia/Jakarta` (UTC+7, no DST).
- The API never accepts a client-supplied `work_date` or clock timestamp.
- Duplicate clock-in → HTTP 409 `ATTENDANCE_ALREADY_EXISTS`; clock-out without clock-in → 400 `CHECK_IN_REQUIRED`; second clock-out → 409 `CHECK_OUT_ALREADY_EXISTS`.
- Test cases: 23:59 and 00:01 Asia/Jakarta, a request crossing UTC midnight, and two concurrent clock-ins for the same employee.

## 8. Clock Window Rules (derived from company settings)

| Rule | Formula (minutes since midnight, Asia/Jakarta) |
|---|---|
| Clock-in opens | `work_start_time − 60` |
| Late | `check_in_at > work_start_time + tolerance` (tolerance `NULL`/0 ⇒ exactly after start) |
| Clock-out opens | `work_end_time` |
| Clock-out closes | `work_end_time + 60` → later returns `CLOCK_OUT_TOO_LATE` (points to the corrections flow) |

Defaults for a newly provisioned company: `09:00`–`17:00`, tolerance `NULL`. `daily-summary` "late" uses the same formula as the frontend (`features/attendance/lib/status.ts`).

## 9. Photo and Attachment Storage Model

```text
Cloudinary asset type: "authenticated"
Keys (public ids):
  attendance/{company_id}/{employee_id}/{yyyy}/{mm}/{uuid}-in    (clock-in)
  attendance/{company_id}/{employee_id}/{yyyy}/{mm}/{uuid}-out   (clock-out)
  leaves/{company_id}/{employee_id}/{yyyy}/{uuid}-attachment
```

- Uploads use `type: "authenticated"`; assets are not publicly listable or fetchable.
- Delivery uses signed URLs with a ≤60-second TTL (token-based signed URLs), returned by `GET /api/attendance/:id/photo-url` as `{ url, expiresAt }`.
- Upload pipeline: allowlist JPG/PNG → enforce 5 MiB → store (EXIF/GPS metadata kept as-is; Cloudinary only strips metadata on *transformed* delivery, and photo URLs deliver the original).
- Deleting a DB row does not delete the object automatically; the hard-delete flow deletes objects best-effort after commit; a retention job is pending O2.

## 10. Migration and Seed

- Prisma Migrate owns schema changes (`prisma migrate dev` locally, `migrate deploy` elsewhere); every migration has a tested rollback or a database backup.
- Seed (`prisma/seed.ts`) creates the demo company **PT Nusantara Digital** with:
  - 1 HR admin: `hr@absensi.test` / `password123`
  - 3 employees with logins: `budi@absensi.test`, `rina@absensi.test` (active), `agus@absensi.test` (inactive — tests rejected login) / `password123`
  - Additional employees without logins (Maya, Dimas, Nadia) for the roster screens
  - A handful of synthetic attendance rows across recent workdays
- Seed passwords are demo-only and must not be reused in any deployed environment.
- No real employee data or personal photos may be inserted before O2/O3 are closed.

## 11. Related Decisions and Open Questions

- **D1** Next.js 16 App Router backend (2026-12-09).
- **D2** Better Auth owns auth/session/OTP (2026-12-11).
- **D3** Cloudinary authenticated assets + signed URLs (2026-12-11); adapter interface allows an S3 swap.
- **D4** Brevo transactional email (2026-12-11).
- **D6** Employee accounts provisioned at creation + Brevo invitation (2026-12-11).
- **D7** HR decision endpoints for corrections complete the frontend gap (2026-12-11).
- **D8** `employee_code` is dropped from the data model and the frontend contract (owner decision, 2026-12-11). Employees are identified by UUID `id` + name + email; HR search matches name/email; the attendance detail screen no longer shows a code row. Migration `drop_employee_code` removes the column without data loss.
- **O2** photo retention/deletion policy before real data.
- **O3** holiday calendar / workday policy (the demo treats every day as a workday).
