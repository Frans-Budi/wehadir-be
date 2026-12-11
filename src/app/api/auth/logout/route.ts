import { withApiErrors } from "@/lib/http";
import { logoutService } from "@/features/auth";

export const POST = withApiErrors(async (request: Request) => logoutService(request));
