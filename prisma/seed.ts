/**
 * Demo seed (docs/prd/erd.md §10). Synthetic data only — never real people.
 *
 * Accounts mirror the frontend demo (absensi-wfh-frontend README):
 *   hr@absensi.test / password123    → HR Admin
 *   budi@absensi.test / password123  → employee (active)
 *   rina@absensi.test / password123  → employee (active)
 *   agus@absensi.test / password123  → employee (inactive; tests rejected login)
 * plus employees without logins (Maya, Dimas, Nadia) for the roster screens.
 *
 * Idempotent: exits when the demo company already exists.
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { getJakartaDateString } from "../src/lib/time";

const DEMO_PASSWORD = "password123";

// The seed runs through tsx outside Next.js; DATABASE_URL supplies credentials.
function parseDatabaseUrl(databaseUrl: string) {
  const url = new URL(databaseUrl);

  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : 3306,
    user: decodeURIComponent(url.username),
    password: url.password ? decodeURIComponent(url.password) : undefined,
    database: url.pathname.replace(/^\//, ""),
  };
}

const connection = parseDatabaseUrl(process.env.DATABASE_URL ?? "");

const prisma = new PrismaClient({
  adapter: new PrismaMariaDb({
    host: connection.host,
    port: connection.port,
    user: connection.user,
    password: connection.password,
    database: connection.database,
  }),
});

function addJakartaDays(baseDateString: string, delta: number): string {
  const base = new Date(`${baseDateString}T00:00:00.000Z`);
  return new Date(base.getTime() + delta * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

/** The n workdays (Mon–Fri) before today in Asia/Jakarta, oldest first. */
function previousWorkdays(count: number): string[] {
  const today = getJakartaDateString();
  const days: string[] = [];

  for (let delta = -1; days.length < count; delta -= 1) {
    const day = addJakartaDays(today, delta);
    const weekday = new Date(`${day}T00:00:00.000Z`).getUTCDay();

    if (weekday !== 0 && weekday !== 6) days.unshift(day);
  }

  return days;
}

/** Jakarta wall-clock minutes → UTC ISO timestamp on the same work date. */
function wibToUtcIso(workDate: string, wibMinutes: number): string {
  const utcMs =
    new Date(`${workDate}T00:00:00.000Z`).getTime() + (wibMinutes - 420) * 60_000;
  return new Date(utcMs).toISOString();
}

async function main(): Promise<void> {
  const existing = await prisma.company.findFirst({
    where: { name: "PT Nusantara Digital" },
  });

  if (existing) {
    console.log("[seed] demo company already exists — nothing to do.");
    return;
  }

  const company = await prisma.company.create({
    data: {
      name: "PT Nusantara Digital",
      address: "Jl. Jend. Sudirman Kav. 52-53, Jakarta Selatan",
      workStartTime: "09:00",
      workEndTime: "17:00",
      lateToleranceMinutes: null,
    },
  });

  const passwordHash = await hashPassword(DEMO_PASSWORD);

  const employeeSpecs = [
    { key: "budi", name: "Budi Santoso", email: "budi@absensi.test", status: "active" as const, login: true },
    { key: "rina", name: "Rina Kartika", email: "rina@absensi.test", status: "active" as const, login: true },
    { key: "agus", name: "Agus Prasetyo", email: "agus@absensi.test", status: "inactive" as const, login: true },
    { key: "maya", name: "Maya Lestari", email: "maya@absensi.test", status: "active" as const, login: false },
    { key: "dimas", name: "Dimas Pratama", email: "dimas@absensi.test", status: "active" as const, login: false },
    { key: "nadia", name: "Nadia Putri", email: "nadia@absensi.test", status: "active" as const, login: false },
  ];

  const employeeIds: Record<string, string> = {};

  for (const spec of employeeSpecs) {
    const employee = await prisma.employee.create({
      data: {
        companyId: company.id,
        fullName: spec.name,
        email: spec.email,
        status: spec.status,
      },
    });
    employeeIds[spec.key] = employee.id;

    if (spec.login) {
      const userId = randomUUID();

      await prisma.user.create({
        data: {
          id: userId,
          name: spec.name,
          email: spec.email,
          emailVerified: true,
          role: "employee",
          companyId: company.id,
          employeeId: employee.id,
          isActive: spec.status === "active",
        },
      });
      await prisma.account.create({
        data: {
          id: randomUUID(),
          accountId: userId,
          providerId: "credential",
          userId,
          password: passwordHash,
        },
      });
    }
  }

  const hrUserId = randomUUID();

  await prisma.user.create({
    data: {
      id: hrUserId,
      name: "Sari Wulandari",
      email: "hr@absensi.test",
      emailVerified: true,
      role: "hr_admin",
      companyId: company.id,
      isActive: true,
    },
  });
  await prisma.account.create({
    data: {
      id: randomUUID(),
      accountId: hrUserId,
      providerId: "credential",
      userId: hrUserId,
      password: passwordHash,
    },
  });

  // Attendance history: one row per workday per clocked employee, times drifting
  // around the 09:00 rule so the demo has both "hadir" and "terlambat" days.
  // Photos are intentionally absent (nullable columns) — clock photos come from
  // real uploads during the demo.
  const workdays = previousWorkdays(10);
  const budiId = employeeIds["budi"];
  const rinaId = employeeIds["rina"];

  const rows: Array<{
    employeeId: string;
    workDate: string;
    wibIn: number;
    wibOut: number | null;
  }> = [];

  workdays.forEach((workDate, dayIndex) => {
    ([budiId, rinaId] as const).forEach((employeeId, employeeIndex) => {
      const wibIn = 8 * 60 + 40 + ((dayIndex * 23 + employeeIndex * 17) % 75);
      const wibOut = wibIn + 8 * 60 + ((dayIndex * 13 + employeeIndex * 29) % 45);
      rows.push({ employeeId, workDate, wibIn, wibOut });
    });
  });

  // Rina already clocked in today without a clock-out so HR screens have
  // same-day data and the employee clock-out flow stays testable.
  rows.push({
    employeeId: rinaId,
    workDate: getJakartaDateString(),
    wibIn: 8 * 60 + 12,
    wibOut: null,
  });

  await prisma.attendance.createMany({
    data: rows.map((row) => ({
      employeeId: row.employeeId,
      workDate: new Date(`${row.workDate}T00:00:00.000Z`),
      checkInAt: new Date(wibToUtcIso(row.workDate, row.wibIn)),
      checkOutAt:
        row.wibOut === null ? null : new Date(wibToUtcIso(row.workDate, row.wibOut)),
      checkInPhotoKey: null,
      checkInPhotoMime: null,
      checkInPhotoSize: null,
    })),
  });

  console.log(
    `[seed] company ${company.id} created; ${employeeSpecs.length} employees, ${rows.length} attendance rows.`,
  );
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error("[seed] failed:", error);
    await prisma.$disconnect();
    process.exit(1);
  });
