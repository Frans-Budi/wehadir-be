import { withApiErrors } from "@wehadir/shared";
import { decideCorrectionService } from "@/features/corrections/service";

export const PATCH = withApiErrors(
  async (request: Request, context: { params: Promise<{ correctionId: string }> }) =>
    decideCorrectionService(request, context),
);
