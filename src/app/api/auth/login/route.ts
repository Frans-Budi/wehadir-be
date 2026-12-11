import { withApiErrors } from "@/lib/http";
import { loginService } from "@/features/auth";

export const POST = withApiErrors(async (request: Request) => loginService(request));
