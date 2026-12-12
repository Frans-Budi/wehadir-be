import { withApiErrors } from "@wehadir/shared";
import { listAttendanceService } from "@/features/attendance/review.service";

export const GET = withApiErrors((request: Request) => listAttendanceService(request));
