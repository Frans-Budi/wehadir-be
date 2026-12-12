import { withApiErrors } from "@wehadir/shared";
import { resendVerificationService } from "@/features/auth";

export const POST = withApiErrors(async (request: Request) => resendVerificationService(request));
