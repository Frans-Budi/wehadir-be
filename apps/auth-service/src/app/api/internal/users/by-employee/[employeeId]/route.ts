import { withApiErrors } from "@wehadir/shared";
import { findUserByEmployeeService } from "@/features/auth";

export const GET = withApiErrors(
  async (request: Request, context: { params: Promise<{ employeeId: string }> }) =>
    findUserByEmployeeService(request, context),
);
