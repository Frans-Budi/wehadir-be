import { withApiErrors } from "@wehadir/shared";
import {
  deleteEmployeeService,
  getEmployeeService,
  updateEmployeeService,
} from "@/features/employee/service";

export const GET = withApiErrors(
  async (request: Request, context: { params: Promise<{ employeeId: string }> }) =>
    getEmployeeService(request, context),
);

export const PATCH = withApiErrors(
  async (request: Request, context: { params: Promise<{ employeeId: string }> }) =>
    updateEmployeeService(request, context),
);

export const DELETE = withApiErrors(
  async (request: Request, context: { params: Promise<{ employeeId: string }> }) =>
    deleteEmployeeService(request, context),
);
