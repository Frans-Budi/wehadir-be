# Wehadir — Backend (Monorepo)

Backend API untuk demo absensi karyawan WFH per-perusahaan: registrasi perusahaan + verifikasi OTP, manajemen karyawan, clock in/out dengan foto, review absensi HR, cuti & izin, dan koreksi "Lupa Absen".

**Arsitektur (PRD v0.4, D9–D16):** microservices dalam **satu monorepo** — `api-gateway` + `auth-service` + `hr-service` (+ `attendance-service` menyusul) — dengan **satu database MySQL shared, single-writer** per tabel (ditegakkan lewat user MySQL `svc_*`). Migrasi strangler: modul yang sudah jadi di-carve bertahap.

| Dokumen | Isi |
|---|---|
| [docs/prd/prd.md](docs/prd/prd.md) | PRD v0.4 — scope, flows, kontrak error, keputusan microservices |
| [docs/prd/erd.md](docs/prd/erd.md) | ERD v2.0 — tabel, invariant, peta kepemilikan tabel per service |
| [docs/architecture.md](docs/architecture.md) | Keputusan stack, diagram, monorepo, runbook, rencana testing |

## Struktur

```text
apps/
├── gateway/            # api-gateway :3001 — satu pintu frontend (thin proxy + introspeksi session)
├── auth-service/       # :4001 — user, session, OTP, register/login, provisioning (D6)
├── hr-service/         # :4002 — companies, employees, undangan (write-owner: svc_hr)
└── attendance-service/ # :4003 — (menyusul) clock in/out, koreksi, leaves
packages/
├── db/                 # satu schema Prisma + migrasi + seed + client (D15)
└── shared/             # kontrak/tipe, error envelope, helper Asia/Jakarta (D13)
```

## Stack

Next.js 16 App Router (route handlers) · Better Auth · Prisma 7 (`@prisma/adapter-mariadb`) · MySQL 8.4 (Docker Compose) · Brevo (email) · Cloudinary (foto privat) · Zod (validasi, mirror frontend) · npm workspaces (D13 dipindahkan dari pnpm karena toolchain lokal).

## Menjalankan (monorepo)

```bash
# 1. Database (satu container, grants svc_* diinisialisasi otomatis)
docker compose up -d

# 2. Environment (.env per app — lihat .env.example di root)
#    apps/auth-service/.env, apps/hr-service/.env, apps/gateway/.env, packages/db/.env

# 3. Schema + seed (dijalankan dari packages/db, pakai user admin)
npm run db:migrate
npm run db:seed

# 4. Jalankan service (3 terminal)
npm run dev:auth        # :4001
npm run dev:hr          # :4002
npm run dev:gateway     # :3001  ← frontend menunjuk ke sini

# typecheck & lint seluruh workspace
npm run typecheck
npm run lint
```

Health: `GET http://localhost:3001/api/health` → agregat `{ services: { auth, hr } }`.

## Akun demo (seed)

| Peran | Email | Password |
|---|---|---|
| HR Admin | `hr@absensi.test` | `password123` |
| Karyawan | `budi@absensi.test` | `password123` |
| Karyawan | `rina@absensi.test` | `password123` |
| Karyawan nonaktif | `agus@absensi.test` | `password123` (dipakai untuk uji penolakan login) |

## Status implementasi

- ✅ Monorepo + `packages/db` (satu schema/migrasi) + `packages/shared` (kontrak & envelope)
- ✅ **auth-service**: routes kontrak `/api/auth/*`, `scripts/otp-dev.ts` (dev-only), internal `session/resolve`, `users/provision|exists|:userId`
- ✅ **hr-service**: `/api/company` (GET semua user, PATCH HR), `/api/employees` CRUD + provisioning D6, internal `companies/ensure`
- ✅ **api-gateway**: proxy kontrak `/api/auth/**`, `/api/employees**`, `/api/company`, health agregat, introspeksi session (cache 30 s), strip/issue context headers
- ✅ Grants `svc_*` (single-writer) via `docker/mysql/init.sql`
- ⏳ attendance-service (clock in/out, koreksi, leaves) — carve berikutnya; saat itu hapus seam `deleteEmployeeService` yang menulis tabel attendance langsung

Kontrak API: lihat `apps/auth-service/src/lib/openapi.ts` → `GET :4001/api/openapi` (JSON) dan `:4001/api/docs` (Scalar UI).
