import { withApiErrors } from "@wehadir/shared";
import { createCorrectionService, listCorrectionsService } from "@/features/corrections/service";

export const POST = withApiErrors((request: Request) => createCorrectionService(request));
export const GET = withApiErrors((request: Request) => listCorrectionsService(request));
