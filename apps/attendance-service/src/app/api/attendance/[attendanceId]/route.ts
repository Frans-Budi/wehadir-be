import { withApiErrors } from "@wehadir/shared";
import { getAttendanceService } from "@/features/attendance/review.service";

export const GET = withApiErrors(
  async (request: Request, context: { params: Promise<{ attendanceId: string }> }) =>
    getAttendanceService(request, context),
);
