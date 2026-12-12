import { withApiErrors } from "@wehadir/shared";
import { decideLeaveService, getLeaveService } from "@/features/leaves/service";

export const GET = withApiErrors(
  async (request: Request, context: { params: Promise<{ leaveId: string }> }) =>
    getLeaveService(request, context),
);

export const PATCH = withApiErrors(
  async (request: Request, context: { params: Promise<{ leaveId: string }> }) =>
    decideLeaveService(request, context),
);
