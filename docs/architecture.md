# Architecture — Wehadir Backend

| | |
|---|---|
| **PRD reference** | `docs/prd/prd.md` v0.3 |
| **ERD reference** | `docs/prd/erd.md` v2.0 |
| **Runtime** | Next.js 16 App Router (route handlers only) |
| **Status** | Base structure scaffolded; endpoint implementation pending |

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
| D8 | **Same-origin proxy** in development | The frontend proxies `/api/*` to this backend (port 3001) via `next.config.ts` rewrites; cookies stay same-origin, no CORS needed. `trustedOrigins` is configured for Better Auth anyway | CORS + `NEXT_PUBLIC_API_BASE_URL` (kept as fallback) |
| D9 | Employee accounts are **auto-provisioned** at employee creation; Brevo emails an invitation with a temporary password | Employees must log in to clock in; no invite portal exists in the frontend | Self-service invites (deferred) |
| D10 | Corrections ("Lupa Absen") get **HR decision endpoints** the mock lacks | Completes the feature contract; fields already exist in the frontend model | Defer (chosen not to) |
| D11 | **No `employee_code`** — employees are identified by UUID id + name + email | Owner decision (2026-12-11): codes were not considered worth a generation concept; the frontend detail screen drops the code row | Sequential per-company code (dropped) |

## 2. System Diagram

```text
                    ┌────────────────────────────┐
                    │  Frontend (Next.js 16)     │
                    │  absensi-wfh-frontend      │
                    │  mock | real mode          │
                    └─────────────┬──────────────┘
                                  │ /api/*  (same-origin rewrite → :3001, credentials include)
                                  ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  Backend (this repo, Next.js App Router, port 3001)                         │
│                                                                             │
│  app/api/auth/{login,register,verify-email,...}/route.ts  ← contract routes │
│  app/api/{employees,attendance,leaves,company,health}/...                    │
│  (Better Auth's native HTTP endpoints are intentionally NOT mounted —       │
│   every auth call goes through auth.api.* inside the contract routes,       │
│   which also enforce our isActive gate.)                                    │
│                                                                             │
│  lib/auth.ts        Better Auth instance (Prisma adapter, emailOTP plugin)  │
│  lib/auth-session   requireSession / requireRole guards                     │
│  lib/http           ApiError + error envelope {error:{code,message,...}}    │
│  lib/time           Asia/Jakarta helpers (work date, clock windows)         │
│  lib/audit          audit_events writer                                     │
│  features/*         services + Zod schemas (auth, employee, attendance,     │
│                     leaves, correction, company)                            │
│  lib/prisma         Prisma 7 client (@prisma/adapter-mariadb)               │
│  lib/storage        Cloudinary adapter (authenticated assets, signed URLs)  │
│  lib/mail           Brevo adapter (OTP, invitations)                        │
└──────────────┬───────────────────────────┬──────────────────┬───────────────┘
               │                           │                  │
               ▼                           ▼                  ▼
     [MySQL 8.4 (Docker)]      [Cloudinary authenticated]  [Brevo API]
       better-auth tables         assets + signed URLs      OTP / invites
       + domain tables
```

## 3. Module Layout

```text
src/
├── app/
│   └── api/
│       ├── health/route.ts                      # liveness + db probe
│       ├── auth/
│       │   ├── login/route.ts                   # POST (contract shape)
│       │   ├── register/route.ts                # POST → challenge
│       │   ├── verify-email/route.ts            # POST → company + session
│       │   ├── resend-verification/route.ts     # POST → rotate OTP
│       │   ├── logout/route.ts                  # POST
│       │   ├── me/route.ts                      # GET  → AuthUser
│       │   └── profile/route.ts                 # PATCH (name)
│       ├── employees/
│       │   ├── route.ts                         # GET list (HR), POST create
│       │   └── [employeeId]/route.ts            # GET / PATCH / DELETE (HR)
│       ├── attendance/
│       │   ├── check-in/route.ts                # POST multipart (employee)
│       │   ├── check-out/route.ts               # POST multipart (employee)
│       │   ├── me/route.ts                      # GET ?date= (employee)
│       │   ├── history/route.ts                 # GET (employee)
│       │   ├── corrections/
│       │   │   ├── route.ts                     # GET (HR list) | POST (employee create)
│       │   │   ├── me/route.ts                  # GET (employee, own)
│       │   │   └── [correctionId]/route.ts      # PATCH (HR decide)
│       │   ├── daily-summary/route.ts           # GET ?date= (HR)
│       │   └── [attendanceId]/
│       │       ├── route.ts                     # GET (HR or owner)
│       │       └── photo-url/route.ts           # GET ?clock=in|out → {url, expiresAt}
│       ├── leaves/
│       │   ├── route.ts                         # GET (role-scoped), POST (employee)
│       │   └── [leaveId]/route.ts               # GET (HR or owner), PATCH (HR decide)
│       └── company/route.ts                     # GET (any user), PATCH (HR)
├── lib/
│   ├── env.ts            # zod-validated environment
│   ├── prisma.ts         # Prisma client singleton (driver adapter)
│   ├── auth.ts           # betterAuth instance (Prisma adapter + emailOTP plugin)
│   ├── auth-session.ts   # session helpers + AuthUser mapping
│   ├── http.ts           # ApiError, error envelope, zod→VALIDATION_ERROR
│   ├── time.ts           # Asia/Jakarta work-date/window helpers
│   ├── audit.ts          # audit_events writer
│   ├── mail/
│   │   ├── brevo.ts      # Brevo HTTP client (sendOtpEmail, sendInvitationEmail)
│   │   └── templates.ts  # Bahasa Indonesia email bodies
│   └── storage/
│       ├── types.ts      # StorageAdapter interface (put/signedUrl/remove)
│       └── cloudinary.ts # Cloudinary implementation (authenticated assets)
├── features/             # services + schemas (implemented per endpoint)
│   ├── auth/  employee/  attendance/  leaves/  correction/  company/
├── types/                # shared API payload types (mirror frontend contract)
└── db → prisma/          # schema.prisma, migrations, seed.ts
prisma/
├── schema.prisma
└── seed.ts
prisma.config.ts           # datasource url + seed command (Prisma 7 config)
docker-compose.yml         # MySQL 8.4 service
.env.example
```

### Layering rules

```text
app/api/**/route.ts  →  features/<name> (service + zod)  →  lib (prisma, auth, storage, mail, time, audit)
                     ↘  lib/auth-session (guard) → lib/auth
lib never imports features or app.
```

- **Route handlers** are thin: parse input, resolve session, call a service, map `ApiError` to the envelope. No business logic inline.
- **Services** own validation, authorization rules, transactional invariants, and audit writes.
- **Adapters** (`lib/storage`, `lib/mail`) are the only places that know vendor APIs; they are swapped by config, not by editing services.

## 4. Request Lifecycle

1. **Session resolution.** Every protected handler calls `requireSession(request)` → `auth.api.getSession({ headers })`. Better Auth verifies the signed cookie against the `session` table.
2. **Authorization.** `requireRole(user, 'hr_admin')` for HR endpoints; ownership checks compare `user.employeeId` for employee data. All reads filter by `user.companyId` (tenant boundary).
3. **Validation.** Zod schemas mirror the frontend's (`features/*/schemas`). Failures throw `ApiError(400, 'VALIDATION_ERROR', …, { field })`.
4. **Execution.** Services run Prisma queries/transactions; the storage adapter handles uploads; the mail adapter sends email (fire-and-forget with logging; not awaited on the hot path per Better Auth timing-attack guidance).
5. **Errors.** Handlers catch `ApiError` and return `{ error: { code, message, details? } }` with the right status; unknown errors log and return a generic 500 `INTERNAL_SERVER_ERROR`.
6. **Audit.** Mutating actions append to `audit_events` (`lib/audit`).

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

- Custom `/api/auth/*` routes preserve the frontend contract. Better Auth's native HTTP endpoints are **not mounted**: every flow calls `auth.api.*` internally, which (a) keeps the public attack surface limited to our contract and (b) lets every sign-in path enforce our `isActive` gate — Better Auth's built-in endpoints would otherwise accept accounts we have deactivated.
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

`.env` is git-ignored; `.env.example` documents every key. `NEXT_PUBLIC_*` is never used in this repo (no browser code).

## 7. Local Development Runbook

```bash
# 1. Database
docker compose up -d                 # MySQL 8.4 on 127.0.0.1:3306

# 2. Environment
cp .env.example .env                 # fill secrets (Brevo, Cloudinary, auth secret)

# 3. Schema + seed
npx prisma migrate dev               # create schema
npx prisma db seed                   # demo accounts (prisma/seed.ts)

# 4. Run
npm run dev                          # backend on :3001
# frontend: set NEXT_PUBLIC_API_MODE=real and the /api rewrite target → :3001
```

Health probe: `GET /api/health` → `{ status: "ok", db: true }`.

## 8. Security Notes

- Authorization is enforced in route handlers/services, never only in the UI.
- Photos: authenticated Cloudinary assets; signed URLs ≤60 s; access is audited (`photo.view`).
- Uploads: allowlist JPG/PNG, 5 MiB cap, random keys, EXIF stripped by Cloudinary defaults.
- Passwords: Better Auth hashing (scrypt by default; custom hash/verify can move to Argon2id later — recorded as acceptable for the demo).
- Sessions: HttpOnly, `SameSite=lax`, `Secure` in production; deactivation revokes sessions in the same transaction.
- Rate limiting on auth endpoints; generic error messages prevent enumeration.
- No secrets in `NEXT_PUBLIC_*` or logs; `audit_events` never stores passwords, tokens, or photo bytes.

## 9. Testing Plan (to be implemented with the endpoints)

| Level | Tool | Scope |
|---|---|---|
| Type | `npm run typecheck` | Whole repo, CI gate |
| Unit | Vitest | `lib/time`, window rules, overlap logic, envelope mapping |
| Integration | Vitest + MySQL (docker) | Employee CRUD, attendance create/read, 409 races, role matrix |
| Contract | Postman collection (planned) | Endpoint contracts for `real` mode |

## 10. Open Items

- Endpoint implementation order: auth → company → employees (+invitations) → attendance → leaves → corrections.
- Frontend gaps recorded in PRD O6 (photo-url `clock=` selector, unverified-email login state, invitation screen).
- Retention job (O2) and holiday policy (O3) remain open.
- CI pipeline (typecheck + integration tests) to be added after the first endpoints land.
