import { withApiErrors } from "@/lib/http";
import { updateProfileService } from "@/features/auth";

export const PATCH = withApiErrors(async (request: Request) => updateProfileService(request));
