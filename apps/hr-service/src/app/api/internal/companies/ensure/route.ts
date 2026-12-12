import { withApiErrors } from "@wehadir/shared";
import { ensureCompanyInternalService } from "@/features/company/ensure.service";

export const POST = withApiErrors(async (request: Request) =>
  ensureCompanyInternalService(request),
);
