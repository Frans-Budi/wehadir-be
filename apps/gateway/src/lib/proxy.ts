import { ApiError } from "@wehadir/shared";
import { env } from "./env";
import { resolveGatewayUser } from "./session";

export interface ProxyOptions {
  forwardCookie?: boolean;
  requireSession?: boolean;
}

const HOP_HEADERS = new Set([
  "host",
  "connection",
  "content-length",
  "transfer-encoding",
  "keep-alive",
  "upgrade",
]);

const GATEWAY_OWNED_HEADERS = new Set([
  "x-user-id",
  "x-user-name",
  "x-user-email",
  "x-role",
  "x-company-id",
  "x-employee-id",
  "x-internal-token",
  "x-request-id",
]);

export async function proxyRequest(
  request: Request,
  serviceOrigin: string,
  options: ProxyOptions = {},
): Promise<Response> {
  let user = null;

  if (options.requireSession) {
    user = await resolveGatewayUser(request);

    if (!user) {
      throw new ApiError(
        401,
        "UNAUTHENTICATED",
        "Sesi Anda sudah berakhir. Silakan masuk kembali.",
      );
    }
  }

  const upstreamUrl = new URL(request.url);
  const targetUrl = `${serviceOrigin}${upstreamUrl.pathname}${upstreamUrl.search}`;

  const headers = new Headers();

  for (const [key, value] of request.headers) {
    const lower = key.toLowerCase();

    if (HOP_HEADERS.has(lower)) continue;
    if (GATEWAY_OWNED_HEADERS.has(lower)) continue; // never trust client-supplied context
    if (lower === "cookie" && !options.forwardCookie) continue;

    headers.append(key, value);
  }

  if (env.INTERNAL_API_TOKEN) {
    headers.set("x-internal-token", env.INTERNAL_API_TOKEN);
  }

  if (user) {
    headers.set("x-user-id", user.id);
    headers.set("x-user-name", encodeURIComponent(user.name));
    headers.set("x-user-email", user.email);
    headers.set("x-role", user.role);
    if (user.companyId) headers.set("x-company-id", user.companyId);
    if (user.employeeId) headers.set("x-employee-id", user.employeeId);
  }

  headers.set("x-request-id", crypto.randomUUID());

  const method = request.method;
  const hasBody = method !== "GET" && method !== "HEAD";

  const response = await fetch(targetUrl, {
    method,
    headers,
    ...(hasBody && request.body ? { body: request.body, duplex: "half" } : {}),
    redirect: "manual",
  });

  return new Response(response.body, {
    status: response.status,
    headers: response.headers,
  });
}
