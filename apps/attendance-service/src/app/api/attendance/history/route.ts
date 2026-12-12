import { withApiErrors } from "@wehadir/shared";
import { myHistoryService } from "@/features/attendance/clock.service";

export const GET = withApiErrors((request: Request) => myHistoryService(request));
