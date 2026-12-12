import { withApiErrors } from "@wehadir/shared";
import { verifyEmailService } from "@/features/auth";

export const POST = withApiErrors(async (request: Request) => verifyEmailService(request));
