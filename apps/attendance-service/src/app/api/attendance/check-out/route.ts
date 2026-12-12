import { withApiErrors } from "@wehadir/shared";
import { checkOutService } from "@/features/attendance/clock.service";

export const POST = withApiErrors((request: Request) => checkOutService(request));
