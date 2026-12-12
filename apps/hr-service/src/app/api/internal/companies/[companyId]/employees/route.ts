import { withApiErrors } from "@wehadir/shared";
import { companyRosterInternalService } from "@/features/employee/roster.service";

export const GET = withApiErrors(
  async (request: Request, context: { params: Promise<{ companyId: string }> }) =>
    companyRosterInternalService(request, context),
);
