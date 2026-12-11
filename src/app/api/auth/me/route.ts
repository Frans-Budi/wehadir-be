import { withApiErrors } from "@/lib/http";
import { meService } from "@/features/auth";

export const GET = withApiErrors(async (request: Request) => meService(request));
