import { withApiErrors } from "@wehadir/shared";
import { createEmployeeService, listEmployeesService } from "@/features/employee/service";

export const GET = withApiErrors(async (request: Request) => listEmployeesService(request));

export const POST = withApiErrors(async (request: Request) => createEmployeeService(request));
