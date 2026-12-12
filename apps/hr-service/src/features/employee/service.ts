import type { Employee } from "@wehadir/db";
import { prisma, recordAudit } from "@wehadir/db";
import {
  ApiError,
  jsonOk,
  readJsonBody,
  type EmployeeContract,
  type EmployeesResponse,
} from "@wehadir/shared";
import { requireCompanyId, requireHrRole, requireSessionContext } from "@/lib/context";
import {
  authDeleteUser,
  authProvisionUser,
  authUpdateUser,
  authUserByEmployeeId,
  authUserExists,
} from "./auth-client";
import { employeeListQuerySchema, employeeSchema, employeeUpdateSchema } from "./schemas";

const DEFAULT_PAGE_SIZE = 10;

function toContract(employee: Employee): EmployeeContract {
  return {
    id: employee.id,
    companyId: employee.companyId,
    fullName: employee.fullName,
    email: employee.email,
    status: employee.status,
    createdAt: employee.createdAt.toISOString(),
    updatedAt: employee.updatedAt.toISOString(),
  };
}

function emailTakenError(): ApiError {
  return new ApiError(409, "EMPLOYEE_EMAIL_EXISTS", "Email karyawan sudah terdaftar.", {
    field: "email",
  });
}

/** GET /api/employees?query=&status=&page= */
export async function listEmployeesService(request: Request): Promise<Response> {
  const user = requireSessionContext(request);
  requireHrRole(user);
  const companyId = requireCompanyId(user);

  const url = new URL(request.url);
  const {
    query,
    status,
    page: pageParam,
    pageSize: pageSizeParam,
  } = employeeListQuerySchema.parse(Object.fromEntries(url.searchParams));

  const page = pageParam ?? 1;
  const pageSize = pageSizeParam ?? DEFAULT_PAGE_SIZE;
  const itemWhere = {
    companyId,
    ...(status && status !== "all" ? { status } : {}),
    ...(query
      ? {
          OR: [{ fullName: { contains: query } }, { email: { contains: query } }],
        }
      : {}),
  };

  const [items, total, active, inactive] = await prisma.$transaction([
    prisma.employee.findMany({
      where: itemWhere,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.employee.count({ where: itemWhere }),
    prisma.employee.count({ where: { companyId, status: "active" } }),
    prisma.employee.count({ where: { companyId, status: "inactive" } }),
  ]);

  const response: EmployeesResponse = {
    items: items.map(toContract),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    summary: { total: active + inactive, active, inactive },
  };

  return jsonOk(response);
}

/** POST /api/employees — create employee + provision login, invite by email. */
export async function createEmployeeService(request: Request): Promise<Response> {
  const user = requireSessionContext(request);
  requireHrRole(user);
  const companyId = requireCompanyId(user);

  const body = employeeSchema.parse(await readJsonBody(request));
  const email = body.email.toLowerCase();

  if (await authUserExists(email)) throw emailTakenError();

  const companyDuplicate = await prisma.employee.findFirst({
    where: { companyId, email },
    select: { id: true },
  });

  if (companyDuplicate) throw emailTakenError();

  const company = await prisma.company.findUnique({
    where: { id: companyId },
    select: { name: true },
  });

  if (!company) {
    throw new ApiError(404, "COMPANY_NOT_FOUND", "Perusahaan tidak ditemukan.");
  }

  const employee = await prisma.employee.create({
    data: { companyId, fullName: body.fullName, email, status: body.status },
  });

  try {
    await authProvisionUser({
      email,
      name: body.fullName,
      employeeId: employee.id,
      companyId,
      companyName: company.name,
      isActive: body.status === "active",
    });
  } catch (error) {
    await prisma.employee.delete({ where: { id: employee.id } }).catch(() => undefined);

    if (error instanceof ApiError && error.code === "EMAIL_EXISTS") throw emailTakenError();

    throw error;
  }

  await recordAudit({
    actorUserId: user.id,
    action: "employee.create",
    entityType: "employee",
    entityId: employee.id,
    metadata: { email },
    ip: null,
  });

  return jsonOk(toContract(employee), 201);
}

/** GET /api/employees/:employeeId */
export async function getEmployeeService(
  request: Request,
  context: { params: Promise<{ employeeId: string }> },
): Promise<Response> {
  const user = requireSessionContext(request);
  requireHrRole(user);
  const companyId = requireCompanyId(user);

  const { employeeId } = await context.params;

  const employee = await prisma.employee.findFirst({
    where: { id: employeeId, companyId },
  });

  if (!employee) {
    throw new ApiError(404, "EMPLOYEE_NOT_FOUND", "Karyawan tidak ditemukan.");
  }

  return jsonOk(toContract(employee));
}

/** PATCH /api/employees/:employeeId */
export async function updateEmployeeService(
  request: Request,
  context: { params: Promise<{ employeeId: string }> },
): Promise<Response> {
  const user = requireSessionContext(request);
  requireHrRole(user);
  const companyId = requireCompanyId(user);

  const { employeeId } = await context.params;
  const body = employeeUpdateSchema.parse(await readJsonBody(request));

  const existing = await prisma.employee.findFirst({
    where: { id: employeeId, companyId },
  });

  if (!existing) {
    throw new ApiError(404, "EMPLOYEE_NOT_FOUND", "Karyawan tidak ditemukan.");
  }

  const nextEmail = body.email !== undefined ? body.email.toLowerCase() : undefined;

  // Validasi email hanya bila field email dikirim DAN nilainya berubah.
  if (nextEmail !== undefined && nextEmail !== existing.email) {
    if (await authUserExists(nextEmail)) throw emailTakenError();

    const companyDuplicate = await prisma.employee.findFirst({
      where: { companyId, email: nextEmail, id: { not: existing.id } },
      select: { id: true },
    });

    if (companyDuplicate) throw emailTakenError();
  }

  const linkedUserId = await authUserByEmployeeId(existing.id);

  // Sync ke login hanya field yang ikut dikirim (partial patch).
  const authPatch = {
    ...(body.fullName !== undefined ? { name: body.fullName } : {}),
    ...(nextEmail !== undefined ? { email: nextEmail } : {}),
    ...(body.status !== undefined ? { isActive: body.status === "active" } : {}),
  };

  if (linkedUserId && Object.keys(authPatch).length > 0) {
    try {
      await authUpdateUser(linkedUserId, authPatch);
    } catch (error) {
      if (error instanceof ApiError && error.code === "EMAIL_EXISTS") throw emailTakenError();

      // Roll back partially applied login changes.
      await authUpdateUser(linkedUserId, {
        name: existing.fullName,
        email: existing.email,
        isActive: existing.status === "active",
      }).catch(() => undefined);

      throw error;
    }
  }

  let updated: Employee;

  try {
    updated = await prisma.employee.update({
      where: { id: existing.id },
      data: {
        ...(body.fullName !== undefined ? { fullName: body.fullName } : {}),
        ...(nextEmail !== undefined ? { email: nextEmail } : {}),
        ...(body.status !== undefined ? { status: body.status } : {}),
      },
    });
  } catch (error) {
    // Compensation: restore the login to the pre-update state.
    if (linkedUserId) {
      await authUpdateUser(linkedUserId, {
        name: existing.fullName,
        email: existing.email,
        isActive: existing.status === "active",
      }).catch(() => undefined);
    }

    throw error;
  }

  await recordAudit({
    actorUserId: user.id,
    action: "employee.update",
    entityType: "employee",
    entityId: existing.id,
    metadata: { fields: Object.keys(body) },
    ip: null,
  });

  return jsonOk(toContract(updated));
}

/** DELETE /api/employees/:employeeId */
export async function deleteEmployeeService(
  request: Request,
  context: { params: Promise<{ employeeId: string }> },
): Promise<Response> {
  const user = requireSessionContext(request);
  requireHrRole(user);
  const companyId = requireCompanyId(user);

  const { employeeId } = await context.params;

  const existing = await prisma.employee.findFirst({
    where: { id: employeeId, companyId },
  });

  if (!existing) {
    throw new ApiError(404, "EMPLOYEE_NOT_FOUND", "Karyawan tidak ditemukan.");
  }

  const linkedUserId = await authUserByEmployeeId(existing.id);

  await prisma.$transaction([
    prisma.attendanceCorrection.deleteMany({ where: { employeeId: existing.id } }),
    prisma.leaveRequest.deleteMany({ where: { employeeId: existing.id } }),
    prisma.attendance.deleteMany({ where: { employeeId: existing.id } }),
  ]);

  if (linkedUserId) {
    await authDeleteUser(linkedUserId);
  }

  await prisma.employee.delete({ where: { id: existing.id } });

  await recordAudit({
    actorUserId: user.id,
    action: "employee.delete",
    entityType: "employee",
    entityId: existing.id,
    metadata: { email: existing.email },
    ip: null,
  });

  return jsonOk(toContract(existing));
}
