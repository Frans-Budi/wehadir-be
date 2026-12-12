import { withApiErrors } from "@wehadir/shared";
import { env } from "@/lib/env";
import { proxyRequest } from "@/lib/proxy";

const toAuth = (request: Request) =>
  proxyRequest(request, env.AUTH_SERVICE_URL, { forwardCookie: true });

export const GET = withApiErrors(toAuth);
export const POST = withApiErrors(toAuth);
export const PATCH = withApiErrors(toAuth);
