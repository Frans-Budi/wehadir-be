import { createHash } from "node:crypto";
import { env } from "./env";

export interface GatewayUser {
  id: string;
  name: string;
  email: string;
  role: "employee" | "hr_admin";
  companyId: string | null;
  employeeId: string | null;
  isActive: boolean;
}

interface CacheEntry {
  user: GatewayUser;
  cachedAt: number;
}

const CACHE_TTL_MS = 30_000;
const CACHE_MAX_SIZE = 1_000;
const cache = new Map<string, CacheEntry>();

function cookieFingerprint(request: Request): string | null {
  const cookie = request.headers.get("cookie");

  if (!cookie) return null;

  return createHash("sha256").update(cookie).digest("hex");
}

function readFromCache(fingerprint: string | null): GatewayUser | null {
  if (!fingerprint) return null;

  const hit = cache.get(fingerprint);

  if (hit && Date.now() - hit.cachedAt < CACHE_TTL_MS) return hit.user;
  if (hit) cache.delete(fingerprint);

  return null;
}

function storeInCache(fingerprint: string | null, user: GatewayUser): void {
  if (!fingerprint) return;

  if (cache.size >= CACHE_MAX_SIZE) cache.clear();
  cache.set(fingerprint, { user, cachedAt: Date.now() });
}

export async function resolveGatewayUser(request: Request): Promise<GatewayUser | null> {
  const fingerprint = cookieFingerprint(request);
  const cached = readFromCache(fingerprint);

  if (cached) return cached;

  const token = env.INTERNAL_API_TOKEN;

  if (!token) {
    console.error("[gateway] INTERNAL_API_TOKEN is not set — cannot introspect sessions");
    return null;
  }

  let response: Response;

  try {
    response = await fetch(`${env.AUTH_SERVICE_URL}/api/internal/session/resolve`, {
      method: "POST",
      headers: {
        "x-internal-token": token,
        cookie: request.headers.get("cookie") ?? "",
      },
    });
  } catch (error) {
    console.error("[gateway] auth-service unreachable:", error);
    return null;
  }

  if (!response.ok) return null;

  const body = (await response.json()) as {
    user: {
      id: string;
      name: string;
      email: string;
      role: string;
      employeeId: string | null;
      companyId: string | null;
    };
  };

  const user: GatewayUser = {
    id: body.user.id,
    name: body.user.name,
    email: body.user.email,
    role: body.user.role === "hr_admin" ? "hr_admin" : "employee",
    companyId: body.user.companyId ?? null,
    employeeId: body.user.employeeId ?? null,
    isActive: true,
  };

  storeInCache(fingerprint, user);

  return user;
}
