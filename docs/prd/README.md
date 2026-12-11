# PRD Docs — Wehadir Backend (WFH Employee Attendance, Per-Company Demo)

Backend repository documentation for `absensi-wfh-karyawan`. All documents are in English; production UI copy and API error messages remain Bahasa Indonesia.

| File | Version | Purpose |
|---|---|---|
| `prd.md` | v0.3 | Product requirements aligned with the implemented frontend: company registration + OTP, employee master + invitations, clock in/out, HR review, leaves, corrections, company settings |
| `erd.md` | v2.0 | Better Auth core tables + domain tables, data dictionary, indexes, invariants, timezone rules, storage model |
| `archive/` | v0.1–v0.2 | Historical copies preserved unchanged (`prd.v0.1.id.md`, `prd.v0.2.md`, `erd.v1.0.md`, critique, templates) |
| `../architecture.md` | — | Stack decisions, system diagram, module layout, request lifecycle, runbook |

## Key Decisions

- **Stack:** Next.js 16 App Router backend; MySQL 8.4 (Docker Compose); Prisma 7 + driver adapter; **Better Auth** (D2); **Brevo** email (D4); **Cloudinary** private storage (D3); same-origin proxy in dev (D5/D8).
- **Attendance rule:** one clock-in (+ optional clock-out) row per employee per `Asia/Jakarta` workday; server timestamps; unique `(employee_id, work_date)`; clock windows derived from company settings.
- **Access:** employees read only their own records; HR reads all company attendance but has no attendance mutation routes; every query is company-scoped.
- **Photos & attachments:** Cloudinary authenticated assets; DB stores only object keys; signed delivery URLs expire in ≤60 seconds.
- **Accounts:** company owners self-register and verify with a 4-digit emailed OTP; employee accounts are provisioned automatically with an emailed invitation (D6).
- **Corrections ("Lupa Absen"):** HR decision endpoints complete the frontend gap (D7).
- **Data:** synthetic accounts and photos only. No real employee data until O2/O3 are closed.

## Before Implementation

1. **O2** — retention and deletion policy before any real data.
2. **O3** — holiday calendar / workday policy for summary rollups.
3. **O6** — frontend contract gaps: `photo-url?clock=out`, unverified-email login state, invitation screen.
4. **O7** — Brevo sender domain verification for email deliverability.

The backend stack and storage/mail providers are recorded (D1–D10) and are not open questions.
