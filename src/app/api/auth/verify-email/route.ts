import { withApiErrors } from "@/lib/http";
import { verifyEmailService } from "@/features/auth";

export const POST = withApiErrors(async (request: Request) => verifyEmailService(request));
