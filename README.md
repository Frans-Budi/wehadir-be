# Wehadir — Backend

Backend API untuk demo absensi karyawan WFH perusahaan (multi-company): registrasi perusahaan + verifikasi OTP, manajemen karyawan, clock in/out dengan foto, review absensi HR, cuti & izin, dan koreksi "Lupa Absen".

Dibangun dengan **Next.js 16 App Router** (route handlers), **Better Auth**, **Prisma 7**, **MySQL 8.4** (Docker Compose), **Brevo** (email), dan **Cloudinary** (penyimpanan foto privat). Frontend ada di repo terpisah `absensi-wfh-frontend`.

**Arsitektur (D12, 2026-12-11):** sesuai mandat perusahaan, backend dipecah menjadi microservices — `api-gateway` + `auth-service`, `hr-service`, `attendance-service` — dalam **monorepo** (pnpm workspaces, `packages/shared` untuk kontrak/tipe). Migrasi dilakukan bertahap (strangler): repo ini berjalan sebagai satu app sampai carve pertama dimulai. Rincian di `docs/architecture.md` §3 dan `docs/prd/prd.md` D9–D12.

| Dokumen | Isi |
|---|---|
| [docs/prd/prd.md](docs/prd/prd.md) | PRD v0.4 — scope, flows, kontrak error, keputusan microservices |
| [docs/prd/erd.md](docs/prd/erd.md) | ERD v2.0 — tabel Better Auth + domain, invariant, index |
| [docs/architecture.md](docs/architecture.md) | Keputusan stack, diagram, runbook, rencana testing |

## Stack

| Area | Pilihan |
|---|---|
| Framework | Next.js 16 (App Router, route handlers saja) |
| Auth | Better Auth — kredensial, session cookie HttpOnly, email OTP (4 digit, 10 menit) |
| Database | MySQL 8.4 via Docker Compose |
| ORM | Prisma 7 + `@prisma/adapter-mariadb` (driver adapter) |
| Validasi | Zod (mirror schema frontend) |
| Email | Brevo HTTP API — OTP registrasi + undangan karyawan |
| Foto | Cloudinary — asset `authenticated` + signed URL ≤60 detik |

## Menjalankan

```bash
# 1. Database
docker compose up -d

# 2. Environment
cp .env.example .env
# isi BETTER_AUTH_SECRET, BREVO_API_KEY, CLOUDINARY_* saat tersedia

# 3. Schema + seed
npm install
npx prisma migrate dev
npm run db:seed

# 4. API di :3001
npm run dev
```

Probe: `GET http://localhost:3001/api/health` → `{ "status": "ok", "db": true }`.

Koneksi frontend (mode `real`): arahkan rewrite `/api/*` frontend ke `http://localhost:3001` (same-origin proxy, tanpa CORS — lihat `docs/architecture.md` D8).

## Akun demo (seed)

| Peran | Email | Password |
|---|---|---|
| HR Admin | `hr@absensi.test` | `password123` |
| Karyawan | `budi@absensi.test` | `password123` |
| Karyawan | `rina@absensi.test` | `password123` |
| Karyawan nonaktif | `agus@absensi.test` | `password123` (dipakai untuk uji penolakan login) |

Maya, Dimas, dan Nadia ada sebagai data karyawan tanpa akun login. Data absensi seed tidak menyertakan foto (kolom nullable) — foto hanya dihasilkan dari clock in/out sungguhan.

## Struktur

```text
src/
├── app/api/            # route handlers (auth, employees, attendance, leaves, company, health)
├── lib/                # env, prisma, auth (Better Auth), auth-session, http, time, audit
│   ├── mail/           # adapter Brevo + template email
│   └── storage/        # interface StorageAdapter + implementasi Cloudinary
├── features/           # service layer + Zod schemas (diisi per endpoint)
├── types/              # kontrak payload API
└── generated/prisma/   # Prisma client (generate, jangan diedit)
prisma/                 # schema, migrations, seed
docs/                   # PRD, ERD, architecture
```

## Scripts

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Dev server backend (port 3001) |
| `npm run build` / `npm start` | Build + production server (port 3001) |
| `npm run typecheck` | `next typegen && tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run db:up` | `docker compose up -d` |
| `npm run db:migrate` | `prisma migrate dev` |
| `npm run db:deploy` | `prisma migrate deploy` |
| `npm run db:seed` | Seed data demo |

## Status implementasi

Selesai di tahap ini: dokumen (PRD v0.4/ERD/architecture — termasuk keputusan microservices D12–D16), Docker MySQL, Prisma schema + migrasi awal, seed, lib layer (env/prisma/auth/session/http/time/audit/mail/storage), health endpoint, dan **auth-service (routes kontrak `/api/auth/*` + internal session resolve)** — terverifikasi end-to-end (register+OTP+verify, login/logout/me/profile, error contract) dan di Postman workspace "2027" (collection `Wehadir`, folder `Auth`).

Belum: carve fisik monorepo (`apps/auth-service` + `packages/shared|db`), route handlers `/api/employees`, `/api/attendance`, `/api/leaves`, `/api/company` — urutan dan rencananya ada di `docs/architecture.md` §10.
