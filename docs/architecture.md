# Architecture — Wehadir Backend

| | |
|---|---|
| **PRD reference** | `docs/prd/prd.md` v0.4 |
| **ERD reference** | `docs/prd/erd.md` v2.0 (ownership split pending — see §10) |
| **Runtime** | Next.js 16 App Router (route handlers) — api-gateway + domain services |
| **Status** | Service split recorded (D12–D16); endpoint implementation pending |

> This document explains how the backend is organized and why. If it conflicts with the PRD, the PRD wins.

## 1. Decisions (Log)

| ID | Decision | Rationale | Alternatives considered |
|---|---|---|---|
| D1 | Next.js 16 App Router route handlers as the backend | Same toolchain as the frontend repo; one deployable; recorded 2026-12-09 | NestJS (superseded), Express |
| D2 | **Better Auth** for authentication | Server sessions, HttpOnly signed cookie, credentials, email-OTP plugin, rate limiting built in; avoids hand-rolled crypto. Password hashing and session/token mechanics are delegated to it | Auth.js, Lucia, hand-rolled sessions (PRD v0.2 approach) |
| D3 | **Cloudinary** for photo/attachment storage (authenticated assets + signed delivery URLs ≤60 s) | Owner choice; generous free tier; EXIF stripped on upload; token-signed URLs support the 60 s TTL. Storage is behind one adapter interface so an S3/MinIO swap stays cheap | S3/R2, MinIO self-hosted |
| D4 | **Brevo** transactional email | Owner choice; HTTP API (no SMTP dependency); free tier covers OTP + invitation volume | SMTP relay, Resend |
| D5 | **MySQL 8.4 via Docker Compose** | Single relational store, local parity with prod target | PostgreSQL + PostGIS (unneeded) |
| D6 | **Prisma 7** + `@prisma/adapter-mariadb` driver adapter | Current-generation Prisma; config lives in `prisma.config.ts`; typed queries + migrations | Prisma 6, Drizzle, raw `mysql2` |
| D7 | **Zod** for request validation, schemas mirroring the frontend's | One validation language across repos; server must not trust client rules | manual parsing |
| D8 | **Same-origin proxy** in development | The frontend proxies `/api/*` to this backend (port 3001) via `next.config.ts` rewrites; cookies stay same-origin, no CORS needed. `trustedOrigins` is configured for Better Auth anyway. Direct browser→gateway calls are also supported since 2026-12-13: gateway `src/proxy.ts` answers CORS preflights for origins listed in `CORS_ALLOWED_ORIGINS` (allowlist + credentials, no wildcard) | CORS + `NEXT_PUBLIC_API_BASE_URL` (now a supported fallback) |
| D9 | Employee accounts are **auto-provisioned** at employee creation; Brevo emails an invitation with a temporary password | Employees must log in to clock in; no invite portal exists in the frontend | Self-service invites (deferred) |
| D10 | Corrections ("Lupa Absen") get **HR decision endpoints** the mock lacks | Completes the feature contract; fields already exist in the frontend model | Defer (chosen not to) |
| D11 | **No `employee_code`** — employees are identified by UUID id + name + email | Owner decision (2026-12-11): codes were not considered worth a generation concept; the frontend detail screen drops the code row | Sequential per-company code (dropped) |
| D12 | **Microservices split** (company mandate, 2026-12-11): `api-gateway` + `auth-service`, `hr-service`, `attendance-service`; leave-, media-, and notification-services are extracted in later phases | Company requirement; supersedes the v0.3 modular-monolith ruling; boundaries follow the existing `features/*` domains | Modular monolith (v0.3), polyrepo |
| D13 | **Monorepo** (pnpm workspaces) with `packages/shared` for contract types, the error envelope, and `lib/time` | Small team + AI-assisted work; contract changes land in one reviewable PR | Polyrepo |
| D14 | **Gateway owns the session check** — introspection against auth-service with a short-TTL cache; services trust only gateway-issued context headers (`X-User-Id`, `X-Company-Id`, `X-Role`) | One auth decision point; the frozen cookie contract is preserved; services stay session-less | JWT access tokens (breaks the cookie contract), per-service session lookups |
| D15 | **One shared MySQL database, single-writer discipline** (owner decision, 2026-12-11, revising the initial database-per-service ruling): all services point at the same database; each service writes only its own tables, enforced by per-service MySQL users (`svc_auth`, `svc_hr`, `svc_attendance`); FKs are kept with RESTRICT across service boundaries; one central Prisma schema + migration history in `packages/db` | Owner wants service separation without database-split complexity; keeps FK integrity, unique constraints, and migrations simple; database-per-service stays a later option | Database-per-service (deferred), no ownership rule at all |
| D16 | **Synchronous HTTP** for internal calls (policy fetch, on-leave rollup, media sign, email send), idempotent where retryable | Demo scale; keeps the PRD's "no event streaming" stance; no broker infra | Message broker / queue (deferred) |

## 2. System Diagram

```text
                    ┌────────────────────────────┐
                    │  Frontend (Next.js 16)     │
                    │  absensi-wfh-frontend      │
                    │  mock | real mode          │
                    └─────────────┬──────────────┘
                                  │ /api/*  (same-origin rewrite → :3001, credentials include)
                                  ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  api-gateway (Next.js App Router, port 3001)                                 │
│                                                                              │
│  app/api/auth/**, employees/**, attendance/**, leaves/**, company, health    │
│  → thin proxy: resolve session, strip inbound X-User-Id/X-Company-Id/X-Role, │
│    issue context headers + X-Request-Id, forward, map errors 1:1             │
│  session introspection → auth-service (cache TTL ≤30 s, token-hash keyed)    │
└───────┬───────────────────────┬───────────────────────┬──────────────────────┘
        │ internal HTTP + INTERNAL_API_TOKEN (private network)
        ▼                       ▼                       ▼
┌───────────────────────┐ ┌───────────────────────┐ ┌──────────────────────────────┐
│ auth-service :4001    │ │ hr-service :4002      │ │ attendance-service :4003     │
│ writes: user, session,│ │ writes: companies,    │ │ writes: attendance, corr.,   │
│ account, verification │ │ employees             │ │ leaves (phase 1)             │
│                       │ │                       │ │                              │
│ lib/auth.ts (Better   │ │ features/company      │ │ features/attendance          │
│ Auth, emailOTP)       │ │ features/employee     │ │ features/correction          │
│ lib/auth-session      │ │ lib/mail (Brevo)      │ │ features/leaves (phase 1)    │
│ features/auth         │ │ invitations, settings │ │ lib/attendance/policy        │
│ users/sessions/OTP    │ │ ensureCompany (int.)  │ │ clock in/out, windows, late  │
└───────────────────────┘ └───────────────────────┘ └──────────────────────────────┘
     adapters (per owning service): storage → Cloudinary · mail → Brevo
```

All services point at **one shared MySQL database** (D15, single-writer): one Prisma schema and one migration history live centrally in `packages/db`; each service connects with its own MySQL user whose grants cover only its owned tables; FKs stay for integrity (RESTRICT across service boundaries); cross-domain mutations flow through service APIs only, with documented read-only exceptions (attendance-service reads `companies` for the work policy).

## 3. Module Layout (monorepo)

```text
wehadir/ (monorepo root, pnpm workspaces)
├── apps/
│   ├── gateway/                        # the current repo's app/api becomes thin proxies (:3001)
│   │   └── src/app/api/**/route.ts     # contract paths unchanged; no business logic
│   ├── auth-service/                   # :4001
│   │   ├── src/lib/{auth,auth-session} # Better Auth + session helpers
│   │   ├── src/features/auth/          # services + Zod schemas
│   │   └── src/lib/mail/               # Brevo adapter (OTP, invitations) — phase 1
│   ├── hr-service/                     # :4002
│   │   └── src/features/{company,employee}/
│   └── attendance-service/             # :4003
│       ├── src/features/{attendance,correction,leaves}/   # leaves extracted in phase 4
│       └── src/lib/attendance/policy.ts
├── packages/
│   ├── db/                             # ONE shared database: schema.prisma + migrations + seed (D15)
│   ├── shared/                         # contract types, error codes + envelope, lib/time, Zod mirrors
│   └── tsconfig/                       # shared presets (optional)
├── docker-compose.yml                  # MySQL 8.4 (one shared database) + services + per-service MySQL users
└── docs/                               # prd/, erd/, architecture.md
```

### Layering rules

```text
gateway route.ts → proxy (session introspection + context) → service route.ts
service route.ts → features/<domain> → service lib (+ packages/shared)
services never import each other's code; cross-service data flows only over HTTP.
```

- **Gateway route handlers** have no business logic: session resolution, context issuance, forwarding, envelope passthrough. Inbound `X-User-Id`/`X-Company-Id`/`X-Role` headers are stripped and re-issued by the gateway only.
- **Service route handlers** parse input, re-check authorization from context headers (defense in depth), call a service, and map `ApiError` to the envelope. No business logic inline.
- **Services** own validation, transactional invariants, and audit writes in their own database.
- **Adapters** (`storage`, `mail`) stay vendor-isolated inside their owning service; they are swapped by config, not by editing services.
- **Shared code** lives only in `packages/shared`; services depend on it, never on each other.
- **Database access** is centralized in `packages/db`: one `schema.prisma`, one migration history, one seed for the shared database (D15). Every service imports the generated client and writes only its owned tables — enforced at the database level by per-service MySQL users, not just by convention.

## 4. Request Lifecycle

1. **Session resolution (gateway).** The gateway resolves the session by introspecting auth-service (`POST /internal/session/resolve`, cache ≤30 s keyed by session-token hash). Inbound `X-User-Id`/`X-Company-Id`/`X-Role` headers are stripped; the gateway re-issues its own.
2. **Forwarding (gateway).** The request is proxied to the owning service with `X-User-Id`, `X-Company-Id`, `X-Role`, `X-Request-Id` and `INTERNAL_API_TOKEN` over the private network.
3. **Authorization (service).** Role checks (`hr_admin` for HR endpoints) and ownership checks (`user.employeeId`) re-run from context headers; all reads filter by `companyId` (tenant boundary).
4. **Validation (service).** Zod schemas mirror the frontend's (`packages/shared`). Failures throw `ApiError(400, 'VALIDATION_ERROR', …, { field })`.
5. **Execution (service).** The service runs Prisma queries/transactions against the shared database — its own tables only (single-writer, D15). Cross-service needs are synchronous HTTP, idempotent where retryable: policy fetch (hr), on-leave rollup (leave data), media sign (storage), email send (fire-and-forget with logging; not awaited on the hot path per Better Auth timing-attack guidance).
6. **Errors.** Handlers catch `ApiError` and return `{ error: { code, message, details? } }` with the right status; the gateway passes envelopes through unchanged; unknown errors log and return a generic 500 `INTERNAL_SERVER_ERROR`.
7. **Audit.** Mutating actions append to `audit_events` (shared table, insert-only for every service).

## 5. Authentication Flow (Better Auth)

```text
register   POST /api/auth/register
           → signUpEmail (autoSignIn: false, requireEmailVerification: true)
           → emailOTP plugin emails a 4-digit OTP (600 s) via sendVerificationOTP → Brevo
           ← { verificationId, email, expiresAt }

verify     POST /api/auth/verify-email { verificationId, code }
           → resolve email by id → auth.api.verifyEmailOTP (autoSignInAfterVerification)
           → creates company + links user (company_id, role=hr_admin) → audit
           ← { user } + session cookie

resend     POST /api/auth/resend-verification { verificationId }
           → auth.api.sendVerificationOTP (email-verification) via Brevo
           ← { verificationId, email, expiresAt }

login      POST /api/auth/login { email, password }
           → auth.api.signInEmail → map errors (INVALID_CREDENTIALS / EMAIL_NOT_VERIFIED)
           → isActive check → ACCOUNT_INACTIVE
           ← { user } + session cookie

me/logout  GET /api/auth/me | POST /api/auth/logout → getSession / signOut
```

- Custom `/api/auth/*` paths are preserved at the gateway; the handlers live in auth-service (the gateway is a proxy in front of them). Better Auth's native HTTP endpoints are **not mounted**: every flow calls `auth.api.*` internally, which (a) keeps the public attack surface limited to our contract and (b) lets every sign-in path enforce our `isActive` gate — Better Auth's built-in endpoints would otherwise accept accounts we have deactivated.
- **verify-email spans services (D16):** auth-service verifies the OTP, then calls hr-service `ensureCompany(userId)` (idempotent) to create the company and promote the user to `hr_admin`. A failure leaves the user verified but company-less; a retry resumes safely because the call is idempotent.
- Rate limiting: Better Auth's built-in limiter protects the auth API; `enabled: true` with per-endpoint overrides on login and OTP.
- `trustedOrigins` lists the frontend origin (dev: `http://localhost:3000`).

## 6. Environment Variables

| Variable | Used by | Example / Notes |
|---|---|---|
| `DATABASE_URL` | Prisma CLI + driver adapter | `mysql://absensi:absensi@127.0.0.1:3306/absensi` |
| `MYSQL_ROOT_PASSWORD`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD` | docker-compose | Keep in `.env` (compose reads it) |
| `BETTER_AUTH_SECRET` | Better Auth | 32+ random bytes; cookie signing + OTP hashing |
| `BETTER_AUTH_URL` | Better Auth | `http://localhost:3001` |
| `FRONTEND_ORIGIN` | trustedOrigins | `http://localhost:3000` |
| `BREVO_API_KEY` | mail adapter | Brevo SMTP/API key — server only |
| `MAIL_FROM` | mail adapter | `"Wehadir <no-reply@yourdomain>"` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | storage adapter | Authenticated-asset uploads |
| `PHOTO_URL_TTL_SECONDS` | storage adapter | default `60` |
| `AUTH_SERVICE_URL`, `HR_SERVICE_URL`, `ATTENDANCE_SERVICE_URL` | gateway (+ services calling each other) | `http://localhost:4001` / `:4002` / `:4003` |
| `INTERNAL_API_TOKEN` | gateway + all services | Shared secret for internal calls; private network only |

In the monorepo, each app has its own `.env` (documented per app in `.env.example`). `DATABASE_URL` points every service at the **same database** but with a **different MySQL user** per service (`svc_auth`, `svc_hr`, `svc_attendance`) whose grants are limited to owned tables plus documented read-only exceptions (e.g. attendance → `companies`); `svc_audit`-style insert-only grants cover `audit_events`.

`.env` is git-ignored; `.env.example` documents every key. `NEXT_PUBLIC_*` is never used in this repo (no browser code).

## 7. Local Development Runbook

```bash
# 0. Workspace
pnpm install                         # monorepo (gateway + services + packages/shared)

# 1. Database (one container, one shared database, per-service users)
docker compose up -d                 # 127.0.0.1:3306 — wehadir DB + svc_auth/svc_hr/svc_attendance grants

# 2. Environment
cp apps/*/.env.example apps/*/.env   # fill secrets (Brevo, Cloudinary, INTERNAL_API_TOKEN, …)

# 3. Schema + seed (central, one migration history)
pnpm --filter @wehadir/db db:migrate && pnpm --filter @wehadir/db db:seed

# 4. Run
docker compose up                    # gateway :3001 + services :4001–:4003
# frontend: set NEXT_PUBLIC_API_MODE=real and the /api rewrite target → :3001
```

Until a service is carved out, this repo still runs standalone exactly as before (`npm run dev`, single Next.js app on :3001) — the split is progressive (strangler), not big-bang.

Health probe: `GET /api/health` → `{ status: "ok", db: true }`.

## 8. Security Notes

- Authorization is enforced in route handlers/services, never only in the UI.
- Photos: authenticated Cloudinary assets; signed URLs ≤60 s; access is audited (`photo.view`).
- Uploads: allowlist JPG/PNG, 5 MiB cap, random keys, EXIF stripped by Cloudinary defaults.
- Passwords: Better Auth hashing (scrypt by default; custom hash/verify can move to Argon2id later — recorded as acceptable for the demo).
- Sessions: HttpOnly, `SameSite=lax`, `Secure` in production; deactivation revokes sessions in the same transaction.
- Rate limiting on auth endpoints; generic error messages prevent enumeration.
- **Trust boundary:** only the gateway is exposed; services accept internal calls only with `INTERNAL_API_TOKEN` on the private network. The gateway strips inbound `X-User-Id`/`X-Company-Id`/`X-Role` and re-issues its own — a client cannot forge context headers.
- Deactivation still revokes sessions in the same auth-service transaction; gateway introspection cache staleness (≤30 s) is the accepted trade-off (D14).
- No secrets in `NEXT_PUBLIC_*` or logs; `audit_events` never stores passwords, tokens, or photo bytes.

## 9. Testing Plan (to be implemented with the endpoints)

| Level | Tool | Scope |
|---|---|---|
| Type | `npm run typecheck` | Whole repo, CI gate |
| Unit | Vitest | `lib/time`, window rules, overlap logic, envelope mapping |
| Integration | Vitest + MySQL (docker) | Per service: employee CRUD (hr), attendance create/read + 409 races (attendance); role matrix at the gateway |
| Contract | Postman collection per service + a gateway collection (planned) | Endpoint contracts for `real` mode; per-service contracts allow independent review and mocks |

## 10. Open Items

- **Carve order (strangler):** auth-service → hr-service → attendance-service; the gateway is this repo's `app/api/**` reduced to proxies. `packages/shared` is extracted first so services do not duplicate contract types.
- **Monorepo carve landed (2026-12-12):** npm workspaces (`apps/gateway|auth-service|hr-service`, `packages/db|shared` — D13 realized with npm instead of pnpm, no global install needed). `packages/db` owns the single schema + migrations + seed + client + audit writer. Per-service MySQL users (`svc_*`) enforce single-writer via `docker/mysql/init.sql`. The `verify-email` → `ensureCompany` seam now runs as a real hr-service internal call (D16); `pending_registrations.companyId` makes it retry-safe.
- **Auth contract routes** live in `apps/auth-service` (`/api/auth/*`, internal `session/resolve` + `users/*`), verified end-to-end through the gateway (register → verify → login → me → company/employees via hr-service).
- **Attendance-service carved (2026-12-12):** clock in/out with photo pipeline (allowlist JPG/PNG ≤5 MiB, Cloudinary authenticated assets, keys only in MySQL), employee me/history, HR daily list + daily-summary + detail + signed photo URLs, corrections ("Lupa Absen") create/me/HR-list/decide, leaves create/list/detail/decide. Roster reads (names, rollups) flow through the hr-service internal endpoint `GET /api/internal/companies/{companyId}/employees` with a ≤30 s caller-side cache; the work policy is read straight from `companies` (documented read-only exception).
- **Photo URL delivery:** URLs signed with the API secret (`sign_url`); they do **not** expire — the photo stays private, but the returned `expiresAt` is indicative only. Exact ≤60 s expiry (PRD US4) requires Cloudinary's premium token-based access (Advanced plan, provisioned by support, which sends the hex key) — not implemented until that is ever enabled.
- **Seam closed:** `hr-service deleteEmployeeService` no longer writes attendance tables — it calls attendance-service `DELETE /api/internal/employees/{employeeId}/records` (erd §5.3 orchestration order); the transitional `svc_hr` grants on attendance tables were revoked (`docker/mysql/init.sql` + live DB).
- ERD v2.0 remains valid for the shared database; extend `erd.md` §1 with the service write-ownership map and the per-service MySQL grants (`svc_*` users, read-only exceptions).
- Internal-call map: attendance → hr (roster fetch, cached ≤30 s), hr → attendance (hard-delete purge), hr → auth (provision/deactivate/delete user), auth → hr (`ensureCompany`).
- Frontend gaps recorded in PRD O6 (photo-url `clock=` selector, unverified-email login state, invitation screen).
- Retention job (O2) and holiday policy (O3) remain open.
- CI pipeline (typecheck + integration tests) to be added after the first endpoints land.
- Later extractions (D9): leave-service out of attendance; media-service around the storage adapter; notification-service around email.
