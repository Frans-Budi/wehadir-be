import { withApiErrors } from "@wehadir/shared";
import { dailySummaryService } from "@/features/attendance/review.service";

export const GET = withApiErrors((request: Request) => dailySummaryService(request));
