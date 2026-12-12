import { randomBytes, randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { prisma, recordAudit } from "@wehadir/db";
import { ApiError, jsonOk, readJsonBody } from "@wehadir/shared";
import { env } from "@/lib/env";
import { sendInvitationEmail } from "@/lib/mail/brevo";
import { requireInternalToken } from "./internal-guard";
import { internalUserUpdateSchema, provisionUserSchema } from "./internal-users.schemas";

/** POST /api/internal/users/provision */
export async function provisionUserService(request: Request): Promise<Response> {
  requireInternalToken(request);

  const body = provisionUserSchema.parse(await readJsonBody(request));
  const email = body.email.toLowerCase();

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });

  if (existing) {
    throw new ApiError(409, "EMAIL_EXISTS", "Email sudah terdaftar sebagai login.", {
      field: "email",
    });
  }

  const temporaryPassword = randomBytes(6).toString("base64url");
  const userId = randomUUID();
  const hashed = await hashPassword(temporaryPassword);

  await prisma.$transaction([
    prisma.user.create({
      data: {
        id: userId,
        name: body.name,
        email,
        emailVerified: true,
        role: "employee",
        employeeId: body.employeeId,
        companyId: body.companyId,
        isActive: body.isActive ?? true,
      },
    }),
    prisma.account.create({
      data: {
        id: randomUUID(),
        accountId: userId,
        providerId: "credential",
        userId,
        password: hashed,
      },
    }),
  ]);

  void sendInvitationEmail({
    email,
    employeeName: body.name,
    companyName: body.companyName,
    temporaryPassword,
    loginUrl: `${env.FRONTEND_ORIGIN}/login`,
  }).catch((error) => {
    console.error("[mail] failed to send invitation:", error);
  });

  await recordAudit({
    actorUserId: null,
    action: "auth.user_provisioned",
    entityType: "user",
    entityId: userId,
    metadata: { email, employeeId: body.employeeId, via: "hr-service" },
    ip: null,
  });

  return jsonOk({ userId }, 201);
}

/** GET /api/internal/users/exists?email= */
export async function userExistsService(request: Request): Promise<Response> {
  requireInternalToken(request);

  const email = new URL(request.url).searchParams.get("email")?.toLowerCase();

  if (!email) {
    throw new ApiError(400, "VALIDATION_ERROR", "Parameter email wajib diisi.", {
      field: "email",
    });
  }

  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });

  return jsonOk({ exists: Boolean(user) });
}

/** PATCH /api/internal/users/:userId */
export async function updateUserInternalService(
  request: Request,
  context: { params: Promise<{ userId: string }> },
): Promise<Response> {
  requireInternalToken(request);

  const { userId } = await context.params;
  const body = internalUserUpdateSchema.parse(await readJsonBody(request));

  const user = await prisma.user.findUnique({ where: { id: userId } });

  if (!user) {
    throw new ApiError(404, "USER_NOT_FOUND", "User tidak ditemukan.");
  }

  const nextEmail = body.email !== undefined ? body.email.toLowerCase() : undefined;

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(nextEmail !== undefined ? { email: nextEmail } : {}),
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
      },
    });

    if (body.isActive === false) {
      await tx.session.deleteMany({ where: { userId } });
    }
  });

  await recordAudit({
    actorUserId: null,
    action: "auth.user_internal_update",
    entityType: "user",
    entityId: userId,
    metadata: { fields: Object.keys(body), via: "hr-service" },
    ip: null,
  });

  const updated = await prisma.user.findUnique({ where: { id: userId } });

  return jsonOk({
    user: {
      id: updated?.id ?? userId,
      name: updated?.name ?? user.name,
      email: updated?.email ?? user.email,
      role: updated?.role ?? user.role,
      employeeId: updated?.employeeId ?? null,
      companyId: updated?.companyId ?? null,
      isActive: updated?.isActive ?? true,
    },
  });
}

/** GET /api/internal/users/by-employee/:employeeId */
export async function findUserByEmployeeService(
  request: Request,
  context: { params: Promise<{ employeeId: string }> },
): Promise<Response> {
  requireInternalToken(request);

  const { employeeId } = await context.params;

  const user = await prisma.user.findUnique({
    where: { employeeId },
    select: { id: true },
  });

  return jsonOk({ userId: user?.id ?? null });
}

/** DELETE /api/internal/users/:userId */
export async function deleteUserInternalService(
  request: Request,
  context: { params: Promise<{ userId: string }> },
): Promise<Response> {
  requireInternalToken(request);

  const { userId } = await context.params;

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });

  if (!user) {
    throw new ApiError(404, "USER_NOT_FOUND", "User tidak ditemukan.");
  }

  // FK cascades remove account + sessions; pending_registrations also cascade.
  await prisma.user.delete({ where: { id: userId } });

  await recordAudit({
    actorUserId: null,
    action: "auth.user_deleted",
    entityType: "user",
    entityId: userId,
    metadata: { via: "hr-service" },
    ip: null,
  });

  return jsonOk({ success: true });
}
