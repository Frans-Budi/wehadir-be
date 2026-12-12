import { withApiErrors } from "@wehadir/shared";
import { photoUrlService } from "@/features/attendance/review.service";

export const GET = withApiErrors(
  async (request: Request, context: { params: Promise<{ attendanceId: string }> }) =>
    photoUrlService(request, context),
);
