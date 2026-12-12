import { withApiErrors } from "@wehadir/shared";
import { logoutService } from "@/features/auth";

export const POST = withApiErrors(async (request: Request) => logoutService(request));
