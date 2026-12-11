import { withApiErrors } from "@/lib/http";
import { registerService } from "@/features/auth";

export const POST = withApiErrors(async (request: Request) => registerService(request));
