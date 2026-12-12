import { withApiErrors } from "@wehadir/shared";
import { env } from "@/lib/env";
import { proxyRequest } from "@/lib/proxy";

const toAttendance = (request: Request) =>
  proxyRequest(request, env.ATTENDANCE_SERVICE_URL, { requireSession: true });

export const GET = withApiErrors(toAttendance);
export const POST = withApiErrors(toAttendance);
export const PATCH = withApiErrors(toAttendance);
export const DELETE = withApiErrors(toAttendance);
