import { withApiErrors } from "@wehadir/shared";
import { getCompanyService, updateCompanyService } from "@/features/company/service";

export const GET = withApiErrors(async (request: Request) => getCompanyService(request));

export const PATCH = withApiErrors(async (request: Request) => updateCompanyService(request));
