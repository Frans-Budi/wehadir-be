import { withApiErrors } from "@wehadir/shared";
import { myCorrectionsService } from "@/features/corrections/service";

export const GET = withApiErrors((request: Request) => myCorrectionsService(request));
