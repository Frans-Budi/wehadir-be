import { withApiErrors } from "@/lib/http";
import { resolveInternalSession } from "@/features/auth";

export const POST = withApiErrors(async (request: Request) => resolveInternalSession(request));
