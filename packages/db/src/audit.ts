import { createHash } from "node:crypto";
import { Prisma } from "./generated/prisma/client";
import { prisma } from "./client";

export interface AuditInput {
  actorUserId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue | null;
  ip?: string | null;
}

export function hashIp(ip: string | null | undefined): string | null {
  if (!ip) return null;
  const salt = process.env.AUDIT_IP_SALT ?? "wehadir-audit-salt";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}

export async function recordAudit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditEvent.create({
      data: {
        actorUserId: input.actorUserId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        metadata: input.metadata ?? undefined,
        ipHash: hashIp(input.ip),
      },
    });
  } catch (error) {
    console.error("[audit] failed to record event:", error);
  }
}
