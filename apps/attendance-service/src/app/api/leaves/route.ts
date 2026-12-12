import { withApiErrors } from "@wehadir/shared";
import { createLeaveService, listLeavesService } from "@/features/leaves/service";

export const GET = withApiErrors((request: Request) => listLeavesService(request));
export const POST = withApiErrors((request: Request) => createLeaveService(request));
