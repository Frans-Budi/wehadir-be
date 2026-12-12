import { withApiErrors } from "@wehadir/shared";
import { updateProfileService } from "@/features/auth";

export const PATCH = withApiErrors(async (request: Request) => updateProfileService(request));
