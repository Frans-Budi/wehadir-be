import { withApiErrors } from "@wehadir/shared";
import { resolveInternalSession } from "@/features/auth";

export const POST = withApiErrors(async (request: Request) => resolveInternalSession(request));
