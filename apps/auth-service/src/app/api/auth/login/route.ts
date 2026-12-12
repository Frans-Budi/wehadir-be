import { withApiErrors } from "@wehadir/shared";
import { loginService } from "@/features/auth";

export const POST = withApiErrors(async (request: Request) => loginService(request));
