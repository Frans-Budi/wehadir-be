import { withApiErrors } from "@wehadir/shared";
import { env } from "@/lib/env";
import { proxyRequest } from "@/lib/proxy";

const toHr = (request: Request) =>
  proxyRequest(request, env.HR_SERVICE_URL, { requireSession: true });

export const GET = withApiErrors(toHr);
export const POST = withApiErrors(toHr);
export const PATCH = withApiErrors(toHr);
export const DELETE = withApiErrors(toHr);
