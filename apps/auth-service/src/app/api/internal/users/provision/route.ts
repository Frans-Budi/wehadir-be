import { withApiErrors } from "@wehadir/shared";
import { provisionUserService } from "@/features/auth";

export const POST = withApiErrors(async (request: Request) => provisionUserService(request));
