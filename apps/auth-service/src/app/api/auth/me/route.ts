import { withApiErrors } from "@wehadir/shared";
import { meService } from "@/features/auth";

export const GET = withApiErrors(async (request: Request) => meService(request));
