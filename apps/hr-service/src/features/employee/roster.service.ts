import { prisma } from "@wehadir/db";
import { jsonOk } from "@wehadir/shared";
import { requireGatewayAuth } from "@/lib/context";

export interface EmployeeLite {
  id: string;
  fullName: string;
  email: string;
  status: "active" | "inactive";
}

/** GET /api/internal/companies/{companyId}/employees */
export async function companyRosterInternalService(
  request: Request,
  context: { params: Promise<{ companyId: string }> },
): Promise<Response> {
  requireGatewayAuth(request);

  const { companyId } = await context.params;

  const employees = await prisma.employee.findMany({
    where: { companyId },
    orderBy: { fullName: "asc" },
    select: { id: true, fullName: true, email: true, status: true },
  });

  const items: EmployeeLite[] = employees.map((employee) => ({
    id: employee.id,
    fullName: employee.fullName,
    email: employee.email,
    status: employee.status,
  }));

  return jsonOk({ items });
}
