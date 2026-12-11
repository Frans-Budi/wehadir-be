# PRD — Wehadir: WFH Employee Attendance (Per-Company Demo)

| | |
|---|---|
| **Slug** | `absensi-wfh-karyawan` |
| **Product type** | Single-tenant-per-company web demo |
| **Platform** | Web |
| **Document version** | v0.4 (microservices split added per company mandate) |
| **Date** | 2026-12-11 |
| **Status** | Draft — hypothesis-driven; not validated for production |
| **Owner** | Frans |
| **Supersedes** | v0.2 (archived at `archive/prd.v0.2.md`) |

> This document specifies a demonstration build, not a production system. The operational problem remains a hypothesis; no production process, users, or usage metrics have been observed. The scope grew beyond v0.2 because the frontend already implements the flows below (register, clock in/out, leaves, corrections, company settings); this version documents the backend contract those screens require. v0.4 adds the company-mandated microservices split of the backend (D9, 2026-12-11); the frontend contract is unchanged.

## 1. Executive Summary

### Problem Statement

The demo must let work-from-home employees clock in and out once per workday with photo evidence and a server-generated timestamp, while company owners (HR admins) manage employee records, review attendance, and decide leave and "lupa absen" (missed-clock) requests without editing attendance. The assumed operational problem is scattered photo evidence and manual recap; this problem has not been validated in a live process.

### Proposed Solution

Build a company-scoped web demo: a company owner registers the company, verifies their email with a 4-digit OTP, and receives an HR Admin account. The owner invites employees (accounts provisioned automatically with an emailed invitation), who clock in and out with photos. HR reviews attendance by day, approves or rejects leave requests and missed-clock corrections, and configures company work hours. The backend is a set of microservices mandated by the company (D9): a Next.js API gateway that preserves the frontend contract, plus auth, company/HR, and attendance services in one monorepo, with Better Auth, MySQL 8 (one shared database with single-writer ownership, Docker Compose), Brevo for email, and Cloudinary for private photo storage. The frontend (`absensi-wfh-frontend`) is a separate Next.js app that calls this API and currently runs in mock mode.

### Success Criteria

| # | Criterion | Target | Measurement |
|---|---|---|---|
| 1 | Company registration + OTP verification produces a company and an HR Admin session | 1 of 1 flow passes | Register a synthetic company end to end |
| 2 | Clock in/out persist with photo, note, and server timestamp | ≥9 of 10 (≥90%) clock pairs | Run the demo scenario with two employee accounts and inspect every record as HR |
| 3 | Core flows pass end to end | 8 of 8: register, login, clock in/out, HR employee CRUD, HR attendance review, leave decide, correction decide, company settings | Acceptance checklist before demo |
| 4 | Role and company boundaries hold | 0 successful cross-employee reads; 0 HR attendance mutations; 0 cross-company reads | Test with employee A, employee B, HR, and a second company's accounts |
| 5 | Emails are delivered | Registration OTP and employee invitations sent via Brevo in demo runs | Inspect Brevo transactional log |

## 2. Problem & Evidence

### Problem

Hypothesis to test: WFH check-in evidence arrives through chat or personal messages; HR must locate the correct submission, match it to an employee and date, and recap it manually. The demo tests whether a centralized, dated record with photo evidence is understandable and operable.

This is not an observed production incident. No running attendance process, user observation, or usage metric exists. The demo proves technical integration and role boundaries; it does not prove operational benefit.

### Evidence

| Evidence | Source | Strength |
|---|---|---|
| The frontend implements register-with-OTP, clock in/out, leaves, corrections, and company settings | `absensi-wfh-frontend` inspection, 2026-12-11 | Strong; the API contract already exists in mock form |
| HR must manage employee master data and view attendance read-only | Product brief, 2026-12-09 | Strong as a role boundary |
| Scattered photo evidence and manual recap are identified as friction | Discovery interview, 2026-12-09 | Medium; the process is hypothetical and unvalidated |
| Employee accounts need a provisioning path (no invite flow existed in the mock) | Gap analysis, 2026-12-11 (decision D6) | Strong as a demo requirement |
| No usage metrics or employee/HR observations exist | None available | No evidence; field validation is required before a pilot |

### Why Now

The frontend contract is fixed; the backend must match it. The owner allocated the window to demonstrate database schema, API CRUD, React–API integration, role-based authorization, email delivery, and photo upload.

## 3. Users, Personas & Stories

### Persona — Company Owner / HR Admin (Primary)

- **Who:** The person who registers the company; maintains employee records, work-hour settings, and reviews attendance.
- **Context:** Desktop or laptop browser; standard forms and data tables; reviews submissions by date and employee.
- **Technology skill:** Not measured. The UI uses conventional form and table patterns.

### Persona — WFH Employee (Secondary)

- **Who:** An invited employee who clocks in/out and submits leave or missed-clock requests.
- **Context:** Laptop or mobile browser; one primary action per visit; may be on a slow connection.
- **Technology skill:** Not measured. The flow must work with a standard browser and a single file upload.

### User Stories

- **US1 — Company registration.** As a company owner, I want to register my company with my own email and password so that I receive an HR Admin account for my company.
  - **AC:** Registration returns an email-verification challenge; no session exists before verification.
  - **AC:** A 4-digit OTP is emailed (Brevo) and expires after 10 minutes; resend rotates it.
  - **AC:** Successful verification creates the company, marks the account HR Admin, starts a session, and can never be reused with another company.
  - **AC:** A duplicate email returns HTTP 409 with `details.field = "email"`.
- **US2 — Employee master.** As HR, I want to create, read, update, deactivate, and hard-delete employee records so that the roster stays current.
  - **AC:** Employee email is unique within the company; duplicate returns 409 with `details.field`.
  - **AC:** Creating an employee provisions a login account automatically and emails an invitation (temp password) via Brevo (D6).
  - **AC:** Deactivation blocks login but preserves history; hard delete removes the account and the employee's attendance, leaves, and corrections.
  - **AC:** Employee-role users receive HTTP 403 on master-data endpoints.
- **US3 — Clock in/out.** As an employee, I want to clock in once and clock out once per workday with an optional note and a required photo so that my attendance is recorded with server time.
  - **AC:** One JPG or PNG file up to 5 MiB is required per clock; timestamp is generated by the server.
  - **AC:** Clock-in opens 60 minutes before the company work start; before that returns 400 `CLOCK_IN_TOO_EARLY`.
  - **AC:** Clock-out runs from the work end to 60 minutes after; outside the window returns `CLOCK_OUT_TOO_EARLY` or `CLOCK_OUT_TOO_LATE`.
  - **AC:** A second clock-in for the same workday returns 409 `ATTENDANCE_ALREADY_EXISTS`; clock-out without clock-in returns 400 `CHECK_IN_REQUIRED`; a second clock-out returns 409 `CHECK_OUT_ALREADY_EXISTS`.
- **US4 — HR attendance review.** As HR, I want to filter and open attendance records and photos so that I can verify submissions.
  - **AC:** HR sees a per-day list with present/late/not-checked-in rollup (`daily-summary`) and opens detail views with photos.
  - **AC:** Photos are delivered through a short-lived signed URL (≤60 seconds), never a public object URL.
  - **AC:** No edit or delete endpoint exists for attendance.
- **US5 — Leave requests.** As an employee, I want to submit cuti, izin, or sakit requests (full-day or hourly, with an optional image attachment) so that HR can decide them.
  - **AC:** HR can filter by status tab and approve/reject only `pending` requests (409 when already decided).
  - **AC:** Overlapping pending/approved requests for the same employee are rejected with 409 `LEAVE_OVERLAPS`.
  - **AC:** Requests for past dates are rejected; hourly leave spans a single date with `endTime` after `startTime`.
- **US6 — Missed-clock corrections ("Lupa Absen").** As an employee, I want to submit a clock-in or clock-out correction for today or a past date so that my record can be repaired by HR.
  - **AC:** One pending correction per (employee, work date, clock type); duplicates return 409.
  - **AC:** HR lists pending corrections and approves or rejects them; the decision stamps `decidedAt` and `decidedBy`.
- **US7 — Company settings.** As HR, I want to set the company name, address, work start/end times, and late tolerance so that clock windows and the late rule reflect our policy.
  - **AC:** `workEndTime` must be after `workStartTime`; tolerance is 0–180 minutes or null.
  - **AC:** Employees can read the company settings (needed to render clock windows); only HR can update.
- **US8 — Access isolation.** As the product owner, I want role and company boundaries enforced by the API so that cross-employee and cross-company access is impossible.
  - **AC:** Employee A receives 403/404 when requesting employee B's record or photo.
  - **AC:** A direct storage URL without a valid signature is rejected.
  - **AC:** HR can read all company attendance but cannot mutate it; every user reads only their own company's data.

### Jobs-to-be-Done

> When a WFH check-in must be verified, I want one dated record with photo evidence, so that I can review it without searching chat threads.

### Not Users

- Payroll staff, leave administrators beyond HR, external auditors.
- Real employees during the demo; all accounts, photos, and records are synthetic.

## 4. Goals & Non-Goals

### Goals

| # | Goal | Metric | Target |
|---|---|---|---|
| G1 | Demonstrate the complete register → invite → clock → review flow | Core flows passing the acceptance checklist | 8 of 8 before the demo |
| G2 | Persist accepted clocks with evidence | Accepted clocks with server timestamp and openable photo | ≥90% of the demo scenario |
| G3 | Enforce role and company boundaries | Cross-employee/cross-company reads; HR attendance mutations | 0 / 0 / 0 |
| G4 | Deliver inside the timebox | Elapsed calendar days from start to demo | Per current plan |

### Non-Goals

- **Prove productivity or full-day work.** One photo records one moment and cannot verify continuous work.
- **Payroll, shifts, lateness escalation, absence letters, or HRIS integration.**
- **Face recognition, GPS, geofencing, activity tracking, or periodic capture.**
- **Production retention policy, real employee data, password reset, or SSO.** Password reset and email change exist in Better Auth's capability set but are out of demo scope.

## 5. Scope & Appetite

- **Appetite:** backend parity with the frontend contract first; polish after.
- **Team:** product owner (full-stack) plus AI-assisted implementation.
- **External deadline:** demo date per owner plan.

### Must Have (Backend v1)

1. Auth: register + OTP verification, login, logout, session (`GET /api/auth/me`), profile name update.
2. Company: read/update settings (name, address, work hours, tolerance).
3. Employee master: list/create/detail/update/deactivate/hard-delete with automatic account provisioning (D6).
4. Attendance: clock in/out (multipart photo + note), my-today, my-history, HR daily list, daily summary, detail, signed photo URLs.
5. Leaves: list (role-scoped), create with optional attachment, detail, HR approve/reject.
6. Corrections: create, my list, HR list, HR decide.
7. Health check + structured audit logging.

### Deliberately Deferred

1. Reports/export, payroll, shift rules, HRIS integration.
2. Password reset, email change, SSO, MFA, org management.
3. Real-data pilot, retention policy, managed production storage.

## 6. Solution Flow

1. The owner opens `/register` and submits company name/address + their own name/email/password.
2. `POST /api/auth/register` validates input, rejects duplicate emails (409), creates the unverified user, and sends a 4-digit OTP via Brevo. The response is a challenge: `{ verificationId, email, expiresAt }` — never the code.
3. The owner enters the OTP on `/register/otp`; `POST /api/auth/verify-email` verifies it, creates the company, promotes the user to `hr_admin` for that company, and starts a session (HttpOnly cookie).
4. HR creates employees; each creation provisions a login and emails an invitation (D6). Deactivation blocks login; hard delete removes the account and authored records.
5. The employee clocks in with a photo (+ optional note) inside the clock-in window; the server generates the timestamp, derives the `Asia/Jakarta` work date, and stores the photo privately (Cloudinary authenticated asset), keeping only the object key in MySQL.
6. The employee clocks out the same way inside the clock-out window; the row is completed, not duplicated.
7. HR reviews `/admin/attendance?date=…`: daily rollup (active/present/late/on-leave/pending/not-checked-in) plus the list and read-only detail with signed photo URLs (≤60 s).
8. Employees submit leaves (day or hour, optional image attachment); HR approves or rejects pending requests. Employees submit missed-clock corrections; HR decides them.
9. HR edits company settings; clock windows and the late rule immediately reflect the new policy.

**Failure conditions:** invalid file type/size is rejected with a named rule; duplicate clock/leave/correction returns 409 without replacing data; an expired session returns 401 and the client returns to login; a network failure never shows a false success; offline submissions are not queued.

**Workday definition:** a calendar date in `Asia/Jakarta`. The server timestamp is authoritative; the client clock is never trusted.

## 7. Functional Requirements

### F1 — Authentication (Better Auth)

- **Purpose:** Own registration, verification, login, and revocable sessions.
- **Behavior:** Better Auth with the Prisma (MySQL) adapter. Email/password credentials, HttpOnly signed session cookie, server-side sessions, built-in rate limiting. Registration requires email verification via a 4-digit OTP delivered by Brevo (`emailOTP` plugin, `otpLength: 4`, 10-minute expiry). Custom route handlers preserve the frontend contract (`/api/auth/*`).
- **Acceptance criteria:**
  - [ ] Valid credentials return the `AuthUser` shape; invalid credentials return a generic 401 `INVALID_CREDENTIALS`.
  - [ ] Unverified accounts cannot log in (`requireEmailVerification`); deactivated accounts return 403 `ACCOUNT_INACTIVE`.
  - [ ] Employee-role requests to HR endpoints return 403 `FORBIDDEN`.
  - [ ] Employee A cannot read employee B's records or photos; cross-company reads return 404.
  - [ ] Expired or revoked sessions return 401 `UNAUTHENTICATED` and the client redirects to login.
  - [ ] OTP never appears in any API response (the mock's `demoCode` field is mock-only).
- **Priority:** Must. **Excluded:** password reset, email change, SSO, MFA, multi-organization per user.

### F2 — Daily Clock In/Out with Photo

- **Purpose:** Record one attendance event pair per workday with verifiable server time.
- **Behavior:** One JPG/PNG up to 5 MiB per clock. `check_in_at` is server UTC; `work_date` is derived in `Asia/Jakarta`; one row per employee per workday (unique constraint, race-safe 409). Clock-out completes the same row. Window rules come from the company policy (clock-in opens 60 min before work start; clock-out from work end to +60 min). Late = check-in after work start + tolerance.
- **Acceptance criteria:** see US3; plus photo pipeline: allowlist, size limit, metadata stripping, random object key, private storage.
- **Priority:** Must. **Excluded:** GPS, face recognition, duration analytics, multiple photos per clock.

### F3 — Employee Master Data

- **Purpose:** HR roster CRUD through API and UI.
- **Behavior:** HR manages full name, email, status. Creating an employee provisions a login account (Better Auth user) and emails an invitation with a temporary password (D6). Deletion is hard (removes the account and authored records; FK cascades) and is exposed with confirmation in the UI. Deactivation (`status = inactive`) blocks login and preserves history.
- **Acceptance criteria:** see US2.
- **Priority:** Must. **Excluded:** bulk import, org chart, phone/address fields.

### F4 — Read-Only Attendance Review

- **Purpose:** Give HR a single place to review submissions.
- **Behavior:** HR sees a per-day list (default today) with employee, work date, times, notes, and photo links, plus `daily-summary` rollup. Detail is deep-linkable. No attendance mutation endpoint exists.
- **Acceptance criteria:** see US4; photo URLs expire in ≤60 seconds.
- **Priority:** Must. **Excluded:** approval, correction of records by HR (records are corrected through the corrections flow), export.

### F5 — Leave Requests

- **Purpose:** Employees request cuti/izin/sakit; HR decides.
- **Behavior:** Full-day (inclusive date range) or hourly (single date + time range) requests with a 10–300 char reason and optional image attachment (stored privately like photos). Overlap rules and past-date rejection are enforced server-side. Only `pending` requests can be decided; the decision stamps `decidedAt`/`decidedBy`.
- **Acceptance criteria:** see US5.
- **Priority:** Must. **Excluded:** quota/entitlement tracking, multi-level approval.

### F6 — Missed-Clock Corrections ("Lupa Absen")

- **Purpose:** Let employees repair a missed clock without touching attendance directly.
- **Behavior:** Employee submits `{ workDate, time, type: clock_in|clock_out, reason }` for today or a past date. One pending correction per (employee, workDate, type). HR lists pending items and decides them; an approved correction is the basis for a later manual record repair (out of demo scope) — the demo records the decision only.
- **Acceptance criteria:** see US6.
- **Priority:** Must. **Excluded:** automatic attendance mutation on approval.

### F7 — Company Settings

- **Purpose:** Per-company work policy.
- **Behavior:** `GET /api/company` for all authenticated users (clock windows are needed by employees); `PATCH /api/company` for HR only. Validation: `HH:mm` values, `workEndTime > workStartTime`, tolerance 0–180 or null.
- **Acceptance criteria:** see US7.
- **Priority:** Must. **Excluded:** holidays calendar, workdays-per-week policy.

### F8 — Persistence and Integration

- **Purpose:** Demonstrate a working Next.js–API–MySQL path.
- **Behavior:** The frontend calls route handlers over HTTPS (same-origin proxy in dev). Handlers validate with Zod, persist through Prisma 7 (driver adapter, MySQL 8 in Docker Compose), send email through Brevo, and store photos through a storage adapter (Cloudinary authenticated assets), keeping only object keys in MySQL.
- **Acceptance criteria:**
  - [ ] Every core flow uses the API and MySQL; records survive reload and server restart.
  - [ ] Automated tests cover employee CRUD and attendance create/read.
  - [ ] No core flow returns mocked data in `real` mode.
- **Priority:** Must. **Excluded:** a second database, event streaming.

## 8. Platform & Non-Functional

### Stack and Environment

| Aspect | Decision | Reason / Constraint |
|---|---|---|
| Backend | Next.js 16 App Router route handlers + TypeScript, split into an api-gateway plus domain services in one monorepo (D1, D9–D12) | Company microservices mandate; the gateway keeps the frozen frontend contract |
| Database | MySQL 8.4 via Docker Compose | Single relational store; local parity with prod target |
| ORM | Prisma 7 + `@prisma/adapter-mariadb` driver adapter | Schema, migrations, typed queries; modern driver-adapter setup |
| Authentication | Better Auth (email/password, server sessions, HttpOnly cookie, email OTP plugin) | Batteries included: sessions, rate limiting, verification; avoids hand-rolling crypto |
| Email | Brevo transactional API (HTTP) | OTP + employee invitations; free tier sufficient for demo |
| File storage | Cloudinary authenticated assets + signed delivery URLs (≤60 s) | Owner decision D3; private photos; generous free tier |
| Validation | Zod (schemas mirrored from the frontend) | Single validation language across repos |
| Logging | Structured logs + `audit_events` table | Demo observability; no passwords or photo bytes logged |
| Frontend | `absensi-wfh-frontend` (Next.js 16, mock/real switch) | Separate repository; real mode targets this backend |

### Platform Matrix

| Capability | Android/iOS native | Web | Desktop native |
|---|---|---|---|
| Login, clock in/out photo, HR administration | No | Required | No |

### Non-Functional Requirements

| Aspect | Target | Verification |
|---|---|---|
| Performance | API p95 ≤2 s with 5 concurrent users and 1,000 attendance rows | Load test with synthetic data |
| Offline | 0 clocks stored without network | Disconnect and verify no record is created |
| Security | 0 cross-employee/cross-company reads; photos private; passwords hashed; login and OTP endpoints rate-limited | Role matrix test, direct URL test, dependency review |
| Accessibility | Backend N/A; frontend owns WCAG baseline | — |
| Localization | API messages in Bahasa Indonesia (the frontend renders them directly); documentation in English | Copy review |
| Logging | Login, clock, employee change, leave decision, photo access; no secrets or photo bytes | Inspect structured logs |
| Data retention | Synthetic data only; production retention pending O2 | Verify seed data contains no real personal data |

### Error Contract (binding for the backend)

All errors use the envelope the frontend already consumes:

```json
{ "error": { "code": "ATTENDANCE_ALREADY_EXISTS", "message": "Anda sudah clock in hari ini…", "details": { "field": "email" } } }
```

Codes: `UNAUTHENTICATED`, `INVALID_CREDENTIALS`, `ACCOUNT_INACTIVE`, `EMAIL_NOT_VERIFIED`, `EMAIL_EXISTS`, `WEAK_PASSWORD`, `INVALID_EMAIL`, `INVALID_CODE`, `CODE_EXPIRED`, `VERIFICATION_NOT_FOUND`, `FORBIDDEN`, `VALIDATION_ERROR`, `INVALID_BODY`, `COMPANY_NOT_FOUND`, `EMPLOYEE_NOT_FOUND`, `EMPLOYEE_EMAIL_EXISTS`, `EMPLOYEE_PROFILE_MISSING`, `EMPLOYEE_INACTIVE`, `PHOTO_REQUIRED`, `INVALID_PHOTO`, `ATTENDANCE_NOT_FOUND`, `ATTENDANCE_ALREADY_EXISTS`, `CHECK_IN_REQUIRED`, `CHECK_OUT_ALREADY_EXISTS`, `CLOCK_IN_TOO_EARLY`, `CLOCK_OUT_TOO_EARLY`, `CLOCK_OUT_TOO_LATE`, `PHOTO_NOT_FOUND`, `LEAVE_NOT_FOUND`, `LEAVE_OVERLAPS`, `LEAVE_ALREADY_DECIDED`, `INVALID_DATE`, `INVALID_DATE_RANGE`, `INVALID_TIME_RANGE`, `INVALID_ATTACHMENT`, `ATTACHMENT_TOO_LARGE`, `CORRECTION_ALREADY_EXISTS`, `NOT_FOUND`.

## 9. AI System Requirements

Not applicable — no AI/LLM component in this version.

## 10. Technical Specifications

> Summary only. The data model is defined in `erd.md`; stack rationale and module layout in `../architecture.md`.

### Architecture Overview

```text
[Frontend Next.js (mock/real)]  —same-origin proxy (dev)→  [api-gateway :3001]
                                                                │ session introspection via auth-service (short cache)
                                                                │ forwards X-User-Id / X-Company-Id / X-Role (+ X-Request-Id)
                        ┌───────────────────────┬───────────────┴──────────────┐
                        ▼                       ▼                              ▼  (HTTP, private network)
              [auth-service :4001]    [hr-service :4002]          [attendance-service :4003]
              Better Auth; users,     companies, employees,       clock in/out, history, daily-summary,
              sessions, verifications invitations, settings       corrections, leaves*
                        └───────────────────────┼──────────────────────────────┘
                                                ▼
                              [MySQL 8 — one shared database (D12)]

              adapters (per owning service): storage → Cloudinary authenticated assets · mail → Brevo
```

\* leaves live inside attendance-service during the first phase and are extracted to `leave-service` later (D9).

MySQL stores metadata and object keys, never photo bytes. All services share **one MySQL database** (D12, single-writer): each service writes only its own tables (enforced by per-service MySQL users), FKs are kept for integrity with RESTRICT across service boundaries, and cross-domain mutations flow only through service APIs. Sessions are server-side rows (Better Auth `session` table) referenced by an HttpOnly signed cookie kept at the gateway.

### Integration Points

| Integration | Type / Data | Auth / Limit |
|---|---|---|
| Frontend ↔ gateway | REST: `/api/auth/*`, `/api/employees*`, `/api/attendance*`, `/api/leaves*`, `/api/company`, `/api/health` (contract unchanged) | Session cookie; same-origin proxy in dev; trusted origins list |
| Gateway ↔ services, service ↔ service | Internal REST over the private network with `INTERNAL_API_TOKEN`; the gateway issues user context headers | Context headers are gateway-issued only (inbound headers stripped); synchronous calls, idempotent where retryable |
| Backend ↔ MySQL | Better Auth core tables + domain tables | Server-side credentials from environment |
| Backend ↔ Cloudinary | Upload (`type: "authenticated"`), signed delivery URL ≤60 s | Private assets; API secret server-side only |
| Backend ↔ Brevo | Transactional email: OTP, employee invitation | API key server-side only; not awaited on the hot path (timing-attack guidance) |

## 11. Assumptions, Constraints & Dependencies

### Assumptions

| ID | Assumption | Risk if Wrong | Validation |
|---|---|---|---|
| A1 | Scattered photo evidence and manual recap are the real operational problem | High | Observe an HR review session before pilot |
| A2 | One clock-in + one clock-out per workday is sufficient | Medium | Confirm with HR before pilot |
| A3 | Company settings (start/end/tolerance) fully define the late rule | Medium | Test the boundary cases (exact start, start+1) |
| A4 | Better Auth's session model satisfies role revocation (deactivate + revoke sessions) | Medium | Test deactivation mid-session |
| A5 | A 4-digit OTP with 10-minute expiry is acceptable for demo verification | Low | Registration run |
| A6 | Employee invitation with a temporary password is acceptable (no self-set-password portal) | Medium | Owner sign-off (D6) |
| A7 | Store UTC; derive and display work dates in Asia/Jakarta | Medium | Test records around midnight |
| A8 | One JPG/PNG up to 5 MiB per clock is sufficient | Medium | Test format and size boundaries |
| A9 | Hard delete of employees is required (with cascades) per the frontend contract | Medium | Confirm with owner |
| A10 | Cloudinary authenticated assets + signed URLs satisfy the privacy requirement | Medium | Direct-URL rejection test |
| A11 | Brevo free tier covers demo email volume | Low | Inspect Brevo logs |
| A12 | UI copy language: API error messages in Bahasa Indonesia, docs in English | Low | Copy review |

### Constraints

- Web only; Next.js frontend + gateway; no native apps.
- Database per service is deferred: **one shared MySQL database** with a single-writer rule — each service writes only its own tables, enforced by per-service MySQL users (D12).
- One clock-in/out pair per workday; HR can mutate employees/leaves decisions/corrections decisions/company settings, but not attendance rows.
- Synthetic data only; no real employee photos or personal records.
- Photos are personal data under Indonesia's UU PDP 27/2022; retention controls are required before real data (O2).

### Dependencies

- Docker (MySQL container) locally.
- Brevo account + verified sender; Cloudinary account with API secret.
- Frontend repository (`absensi-wfh-frontend`) for the UI; contract documented in its README.

## 12. Rabbit Holes & No-Gos

### Rabbit Holes

- **Multiple database adapters or a storage abstraction beyond one interface.** One Prisma/MySQL path and one storage adapter interface is enough.
- **Message brokers and event streaming.** Service-to-service calls are synchronous HTTP; a broker is deferred until a real need appears. Microservices themselves are no longer a rabbit hole: the company mandates the split (D9), superseding the v0.3 modular-monolith ruling.
- **Face recognition or GPS.** Privacy risk, out of demo.
- **Custom crypto.** Better Auth owns password hashing, session tokens, and OTP storage; do not reimplement.

### No-Gos

- Payroll, leave quotas, overtime, shift scheduling, manager hierarchies.
- Activity tracking, screenshot capture, keystroke logging, or continuous monitoring.
- Report export, HRIS integration, historical migration.
- Real employee data or real personal photos in the demo.
- HR mutation of attendance rows.

## 13. Risks & Roadmap

### Technical Risks

| # | Risk | Likelihood / Impact | Mitigation and Trigger |
|---|---|---|---|
| R1 | Cloudinary signed-URL TTL mechanics don't match the 60 s requirement | Medium / Medium | Spike early; fall back to short-TTL token URLs; if unsuitable, swap the storage adapter for S3/MinIO |
| R2 | Better Auth + Prisma 7 driver-adapter integration has undocumented rough edges | Medium / Medium | Follow the documented adapter path; keep the auth surface small; custom route handlers isolate the contract |
| R3 | Employee invitation emails land in spam (free sender domain) | Medium / Medium | Verify the sender domain in Brevo; note DMARC/DKIM setup |
| R4 | Scope exceeds the window | Medium / High | Protect the core flows; defer everything not in Must Have |
| R5 | Real data enters without retention controls | Low during demo / High for pilot | Synthetic data only until O2 is closed |

### Phased Rollout

| Phase | Content | Exit Criteria |
|---|---|---|
| MVP (backend parity, services carved) | Gateway + auth-service + hr-service + attendance-service (leaves inside attendance): auth + OTP, company, employees + invitations, clock in/out, HR review, leaves, corrections | 8 of 8 flows pass against the real API through the gateway; 0 boundary violations |
| v1.1 (pilot) | Real-data policy, retention, access review, HR feedback | Retention and access approved; HR completes a review session |
| v2.0 (extension) | Reports/export, quotas, shift rules, HRIS integration, password reset portal | Pilot evidence shows demand |

- **Rollback:** Disable the demo URL, revoke synthetic accounts, delete test data. Do not migrate demo data to production.
- **Monitoring:** Structured logs for login, clock, and master changes; daily review during the demo window.

## 14. Open Questions

| # | Question | Impact | Owner | Status |
|---|---|---|---|---|
| O2 | How long may attendance photos be retained, and how are they deleted before a real-data pilot? | High: privacy/retention risk | Product owner / HR | Open; does not block the synthetic demo |
| O3 | Holiday calendar and workdays policy (Saturday? national holidays?) — the demo treats every day as a workday | Medium: summary rollups assume all active employees clock every day | Product owner / HR | Open |
| O6 | Frontend contract gaps to close for `real` mode: (a) `GET /api/attendance/:id/photo-url` needs a `clock=in|out` selector for the check-out photo; (b) the login screen needs a "verify your email" state; (c) an employee-invitation screen/state for the temp password | Medium: blocks specific screens in real mode | Product owner | Open; backend ships (a) and (b) contract-compatible |
| O7 | Employee invitation deliverability (Brevo sender domain verification) | Medium: demo can't be run without receiving emails | Product owner | Open; doesn't block code |

**Recorded decisions** (removed from open questions):

- **D1** — Next.js 16 App Router is the backend (2026-12-09). Default; not reopened.
- **D2** — Better Auth owns authentication, sessions, and OTP verification (2026-12-11). Password hashing and session/token mechanics delegated to Better Auth.
- **D3** — Cloudinary is the photo storage provider (authenticated assets + signed delivery URLs); the storage adapter interface allows a later swap to S3-compatible storage.
- **D4** — Brevo is the transactional email provider (registration OTP, employee invitations).
- **D5** — Development connectivity: same-origin proxy (frontend rewrites `/api/*` to this backend); no CORS in dev. `trustedOrigins` configured for Better Auth.
- **D6** — Employee accounts are provisioned automatically at employee creation; Brevo emails an invitation with a temporary password. No self-service invite portal in the demo.
- **D7** — The corrections ("Lupa Absen") flow includes HR decision endpoints (`GET /api/attendance/corrections`, `PATCH /api/attendance/corrections/:id`), which the frontend mock does not have yet; the backend contract completes the feature.
- **D8** — `employee_code` is dropped entirely (owner decision, 2026-12-11): no column in `employees`, no field in the frontend contract. Employees are identified by name and email in the HR UI; attendance-list search matches name only.
- **D9** — Microservices split mandated by the company (2026-12-11): `api-gateway` + `auth-service`, `hr-service`, `attendance-service`; leave-, media-, and notification-services are extracted in later phases. Supersedes the v0.3 "modular monolith" ruling. Message brokers remain excluded.
- **D10** — Monorepo (pnpm workspaces) with a shared package for contract types, the error envelope, and `Asia/Jakarta` time helpers.
- **D11** — The api-gateway terminates the frontend contract and verifies sessions by introspecting auth-service (short-TTL cache); downstream services trust only gateway-issued `X-User-Id`/`X-Company-Id`/`X-Role` headers on the private network.
- **D12** — One shared MySQL database with a single-writer rule (owner decision, 2026-12-11, revising the initial database-per-service ruling): all services point at the same database; each service writes only its own tables, enforced by per-service MySQL users; FKs are kept for integrity (RESTRICT across service boundaries); cross-domain mutations flow only through service APIs.
