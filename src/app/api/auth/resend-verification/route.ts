import { withApiErrors } from "@/lib/http";
import { resendVerificationService } from "@/features/auth";

export const POST = withApiErrors(async (request: Request) => resendVerificationService(request));
