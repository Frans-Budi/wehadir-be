import { withApiErrors } from "@wehadir/shared";
import { myAttendanceService } from "@/features/attendance/clock.service";

export const GET = withApiErrors((request: Request) => myAttendanceService(request));
