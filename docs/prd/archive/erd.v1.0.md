# ERD — WFH Employee Attendance Demo

| | |
|---|---|
| **Related PRD** | `prd.md` v0.2 |
| **Database** | MySQL 8 |
| **ORM** | Prisma |
| **Version** | v1.0 |
| **Date** | 2026-12-09 |
| **Status** | Draft for implementation; synthetic data only |

> Scope: five persisted entities for the demo. Attendance photos are not stored as BLOBs; the database stores only an object key, and the object lives in a private bucket.

## 1. Entity Overview

| Entity | Purpose | Lifetime |
|---|---|---|
| `employees` | Employee master data owned by HR | Retained; deactivated, not hard-deleted |
| `users` | Login identity and role for employee or HR | Deactivated with the employee; sessions revoked |
| `attendance` | One check-in per employee per Asia/Jakarta workday | Retained; no HR mutation route |
| `sessions` | Revocable server-side login sessions | Deleted on logout or expiry |
| `audit_events` | Append-only security and change log | Retained for the demo; production retention pending O2 |

## 2. Diagram

```mermaid
erDiagram
    EMPLOYEES ||--o| USERS : "has login"
    EMPLOYEES ||--o{ ATTENDANCE : "submits"
    USERS ||--o{ SESSIONS : "owns"
    USERS ||--o{ AUDIT_EVENTS : "acts"

    EMPLOYEES {
        string id PK
        string employee_code UK
        string full_name
        string email UK
        string status
        datetime created_at
        datetime updated_at
    }

    USERS {
        string id PK
        string email UK
        string password_hash
        string role
        string employee_id FK
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    ATTENDANCE {
        string id PK
        string employee_id FK
        date work_date
        datetime check_in_at
        string photo_key UK
        string photo_mime
        int photo_size
        datetime created_at
    }

    SESSIONS {
        string id PK
        string user_id FK
        datetime expires_at
        datetime created_at
        datetime last_seen_at
    }

    AUDIT_EVENTS {
        string id PK
        string actor_user_id FK
        string action
        string entity_type
        string entity_id
        json metadata
        string ip_hash
        datetime created_at
    }
```

## 3. Relationships

| Relationship | Cardinality | Foreign Key | Delete / Update Behavior | Notes |
|---|---|---|---|---|
| `employees` → `users` | 1 employee has 0 or 1 login | `users.employee_id` → `employees.id` | `ON DELETE RESTRICT`, `ON UPDATE CASCADE` | HR users have `employee_id = NULL`; MySQL allows multiple NULL values in a unique index. Hard delete is out of scope, so RESTRICT prevents an orphan employee login. |
| `employees` → `attendance` | 1 employee has 0..N check-ins | `attendance.employee_id` → `employees.id` | `ON DELETE RESTRICT`, `ON UPDATE CASCADE` | Employees are deactivated, never hard-deleted through the API |
| `users` → `sessions` | 1 user has 0..N sessions | `sessions.user_id` → `users.id` | `ON DELETE CASCADE`, `ON UPDATE CASCADE` | Deactivation revokes sessions in the same transaction |
| `users` → `audit_events` | 1 user has 0..N audit events | `audit_events.actor_user_id` → `users.id` | `ON DELETE SET NULL`, `ON UPDATE CASCADE` | `NULL` actor represents a system event |

## 4. Data Dictionary

### 4.1 `employees`

| Column | Type | Null | Default | Constraints | Notes |
|---|---|---|---|---|---|
| `id` | `CHAR(26)` | No | — | PK | ULID; sortable and opaque |
| `employee_code` | `VARCHAR(32)` | No | — | UNIQUE | HR-facing identifier |
| `full_name` | `VARCHAR(120)` | No | — | — | Display name |
| `email` | `VARCHAR(255)` | No | — | UNIQUE | Canonical employee email; synchronized to the linked `users.email` when a login exists |
| `status` | `ENUM('active','inactive')` | No | `'active'` | — | Canonical employment state; drives the linked user’s `is_active` |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | — | UTC |
| `updated_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | `ON UPDATE CURRENT_TIMESTAMP(3)` | UTC |

### 4.2 `users`

| Column | Type | Null | Default | Constraints | Notes |
|---|---|---|---|---|---|
| `id` | `CHAR(26)` | No | — | PK | ULID |
| `email` | `VARCHAR(255)` | No | — | UNIQUE | Login identifier; equals `employees.email` when `role = employee`; independent for HR |
| `password_hash` | `VARCHAR(255)` | No | — | — | Argon2id encoded hash; never returned by the API |
| `role` | `ENUM('employee','hr_admin')` | No | — | CHECK (see §5.2) | `employee` requires `employee_id`; `hr_admin` requires `employee_id IS NULL` |
| `employee_id` | `CHAR(26)` | Yes | `NULL` | UNIQUE, FK → `employees.id` ON DELETE RESTRICT, CHECK (see §5.2) | Required for `employee`; `NULL` only for `hr_admin`; one login per employee |
| `is_active` | `TINYINT(1)` | No | `1` | — | Login eligibility; for employee users it must match `employees.status` (see §5.3) |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | — | UTC |
| `updated_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | `ON UPDATE CURRENT_TIMESTAMP(3)` | UTC |

### 4.3 `attendance`

| Column | Type | Null | Default | Constraints | Notes |
|---|---|---|---|---|---|
| `id` | `CHAR(26)` | No | — | PK | ULID |
| `employee_id` | `CHAR(26)` | No | — | FK → `employees.id` | Owner of the check-in |
| `work_date` | `DATE` | No | — | UNIQUE (`employee_id`, `work_date`) | Calendar date in `Asia/Jakarta` |
| `check_in_at` | `DATETIME(3)` | No | — | — | Server timestamp in UTC |
| `photo_key` | `VARCHAR(512)` | No | — | UNIQUE | Object key in private storage; no public URL |
| `photo_mime` | `VARCHAR(64)` | No | — | — | Normalized output, expected `image/jpeg` |
| `photo_size` | `INT UNSIGNED` | No | — | — | Stored object size in bytes |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | — | UTC |

**Invariant:** `work_date` is derived from `check_in_at` using the `Asia/Jakarta` calendar date at insert time. The unique key makes a duplicate check-in race-safe.

### 4.4 `sessions`

| Column | Type | Null | Default | Constraints | Notes |
|---|---|---|---|---|---|
| `id` | `CHAR(43)` | No | — | PK | Random 256-bit session identifier, base64url encoded |
| `user_id` | `CHAR(26)` | No | — | FK → `users.id` | Session owner |
| `expires_at` | `DATETIME(3)` | No | — | — | Absolute expiry; UTC |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | — | UTC |
| `last_seen_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | — | Updated on authenticated requests if idle timeout is enabled |

### 4.5 `audit_events`

| Column | Type | Null | Default | Constraints | Notes |
|---|---|---|---|---|---|
| `id` | `CHAR(26)` | No | — | PK | ULID |
| `actor_user_id` | `CHAR(26)` | Yes | `NULL` | FK → `users.id` | `NULL` for system events |
| `action` | `VARCHAR(64)` | No | — | — | e.g. `login_success`, `check_in`, `employee_update`, `photo_view` |
| `entity_type` | `VARCHAR(64)` | No | — | — | e.g. `attendance`, `employee`, `session` |
| `entity_id` | `VARCHAR(64)` | Yes | `NULL` | — | String to support multiple entity ID formats |
| `metadata` | `JSON` | Yes | `NULL` | — | Never contains passwords, session IDs, or photo bytes |
| `ip_hash` | `VARCHAR(64)` | Yes | `NULL` | — | Salted hash, not a raw IP |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | — | UTC; append-only |

## 5. Enums and Invariants

### 5.1 Enums

| Name | Values | Rule |
|---|---|---|
| `users.role` | `employee`, `hr_admin` | Exactly one role per user |
| `employees.status` | `active`, `inactive` | Canonical employment state |
| Workday | `DATE` in `Asia/Jakarta` | One attendance row per employee per workday |
| Attendance mutation | — | No PATCH or DELETE route for `attendance` |
| Photo storage | — | `photo_key` points to a private object; no BLOB, no public bucket |
| Audit log | — | Append-only; no update or delete route |

### 5.2 Role and Employee Link

- `role = 'employee'` requires `employee_id IS NOT NULL` and a matching `employees` row.
- `role = 'hr_admin'` requires `employee_id IS NULL`.
- Enforce the combination with a table check:
  `CHECK ((role = 'employee' AND employee_id IS NOT NULL) OR (role = 'hr_admin' AND employee_id IS NULL))`.
- `users.employee_id` is unique, so one employee has at most one login.
- An employee may exist without a login; the demo seed provisions one login per employee. An employee-role user may not exist without an employee row.
- `ON DELETE RESTRICT` on `users.employee_id` prevents an employee login from becoming orphaned. Employees are deactivated, not hard-deleted.

### 5.3 Status and Login State

- `employees.status` is the canonical employment state.
- When an employee has a linked user:
  - `employees.status = 'active'` requires `users.is_active = 1`.
  - `employees.status = 'inactive'` requires `users.is_active = 0`; all sessions for that user are deleted in the same transaction.
- Reactivation sets `employees.status = 'active'` and `users.is_active = 1`, but does not restore old sessions; the user must sign in again. If email synchronization fails, the reactivation transaction rolls back.
- Deactivation does not delete attendance or audit history.
- HR users have no employee row; their `is_active` value is independent of employee status.
- The cross-table rule is enforced by the service transaction and covered by integration tests. The demo does not use a database trigger.

### 5.4 Email Synchronization

- `employees.email` is the canonical employee identity and contact value.
- For `role = 'employee'`, `users.email` must equal the linked `employees.email`. `users.email` is the login lookup; `employees.email` is the HR-facing record.
- An HR email change runs in one transaction: update `employees.email`, update the linked `users.email`, then commit. A unique conflict returns HTTP 409 and rolls back both updates.
- If the employee has no linked user, only `employees.email` changes.
- `role = 'hr_admin'` users have no employee row; their `users.email` is independent.
- The two unique constraints remain in place; transactional synchronization is the application-level invariant.

## 6. Indexes and Constraints

| Table | Name | Type | Columns | Purpose |
|---|---|---|---|---|
| `employees` | `uq_employees_code` | UNIQUE | `employee_code` | Prevent duplicate employee codes |
| `employees` | `uq_employees_email` | UNIQUE | `email` | Prevent duplicate employee emails |
| `users` | `uq_users_email` | UNIQUE | `email` | Prevent duplicate logins |
| `users` | `uq_users_employee` | UNIQUE | `employee_id` | One login per employee; multiple NULLs allowed for HR |
| `users` | `chk_users_role_employee` | CHECK | `role`, `employee_id` | Enforce employee → employee_id; hr_admin → NULL |
| `attendance` | `uq_attendance_employee_date` | UNIQUE | `employee_id`, `work_date` | Race-safe duplicate prevention |
| `attendance` | `uq_attendance_photo_key` | UNIQUE | `photo_key` | One attendance row per stored object |
| `attendance` | `idx_attendance_work_date` | INDEX | `work_date` | HR date filtering |
| `sessions` | `idx_sessions_user` | INDEX | `user_id` | Revoke all sessions for a user |
| `sessions` | `idx_sessions_expires` | INDEX | `expires_at` | Expiry cleanup |
| `audit_events` | `idx_audit_created` | INDEX | `created_at` | Time-range review |
| `audit_events` | `idx_audit_entity` | INDEX | `entity_type`, `entity_id` | Trace one record |
| `audit_events` | `idx_audit_actor` | INDEX | `actor_user_id`, `created_at` | Review actor activity |

## 7. Time Zone and Duplicate Rule

- `check_in_at` is written by the server in UTC.
- `work_date` is computed at insert time as the calendar date of `check_in_at` in `Asia/Jakarta`.
- The API must not accept a client-supplied `work_date` or `check_in_at`.
- A duplicate insert returns HTTP 409 and leaves the first row unchanged.
- Test cases: 23:59 and 00:01 Asia/Jakarta, a request that crosses UTC midnight, and two concurrent requests for the same employee and workday.

## 8. Photo Storage Model

```text
attendance/{employee_id}/{yyyy}/{mm}/{uuid}.jpg
```

- The bucket is private; no public ACL and no permanent object URL.
- The API issues a signed URL with a maximum 60-second lifetime.
- The upload pipeline decodes, resizes to a maximum 1600 px edge, strips metadata, and re-encodes as JPEG.
- `photo_key` is generated server-side; the original filename is never used.
- Deleting the database row does not delete the object automatically; a retention job must delete both in a defined order.

## 9. Migration and Seed

- Prisma Migrate owns schema changes; every migration has a tested rollback or a database backup.
- Seed data: two employees, one HR user, and twenty synthetic attendance rows distributed across workdays.
- Seed passwords are demo-only and must not be reused in any deployed environment.
- No real employee data or personal photos may be inserted before O1–O3 are closed.

## 10. Related Decisions and Open Questions

- **D1:** Next.js 16 App Router is the recorded backend choice (owner decision, 2026-12-09); it supersedes the NestJS requirement in PRD v0.1.
- **O1:** private object-storage provider and cost; required before deployment.
- **O2:** photo retention and deletion; required before real data.
- **O3:** work calendar, hours, and lateness policy; required before a pilot.
- **O5:** implementation capacity and owner availability; required before the 3–5 day window starts.
