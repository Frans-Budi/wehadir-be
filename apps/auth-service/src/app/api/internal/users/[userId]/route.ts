import { withApiErrors } from "@wehadir/shared";
import { deleteUserInternalService, updateUserInternalService } from "@/features/auth";

export const PATCH = withApiErrors(
  async (request: Request, context: { params: Promise<{ userId: string }> }) =>
    updateUserInternalService(request, context),
);

export const DELETE = withApiErrors(
  async (request: Request, context: { params: Promise<{ userId: string }> }) =>
    deleteUserInternalService(request, context),
);
