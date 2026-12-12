import { withApiErrors } from "@wehadir/shared";
import { userExistsService } from "@/features/auth";

export const GET = withApiErrors(async (request: Request) => userExistsService(request));
