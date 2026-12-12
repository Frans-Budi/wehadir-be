import { withApiErrors } from "@wehadir/shared";
import { checkInService } from "@/features/attendance/clock.service";

export const POST = withApiErrors((request: Request) => checkInService(request));
