import { withApiErrors } from "@wehadir/shared";
import { purgeEmployeeRecordsService } from "@/features/purge/service";

export const DELETE = withApiErrors(
  async (request: Request, context: { params: Promise<{ employeeId: string }> }) =>
    purgeEmployeeRecordsService(request, context),
);
