import { prisma, recordAudit } from "@wehadir/db";
import { cloudinaryStorage, jsonOk } from "@wehadir/shared";
import { requireGatewayAuth } from "@/lib/context";

export async function purgeEmployeeRecordsService(
  request: Request,
  context: { params: Promise<{ employeeId: string }> },
): Promise<Response> {
  requireGatewayAuth(request);

  const { employeeId } = await context.params;

  const [attendances, leaveAttachments] = await Promise.all([
    prisma.attendance.findMany({
      where: { employeeId },
      select: { checkInPhotoKey: true, checkOutPhotoKey: true },
    }),
    prisma.leaveRequest.findMany({
      where: { employeeId },
      select: { attachmentKey: true },
    }),
  ]);

  const objectKeys = [
    ...attendances.flatMap((record) => [record.checkInPhotoKey, record.checkOutPhotoKey]),
    ...leaveAttachments.map((leave) => leave.attachmentKey),
  ].filter((key): key is string => Boolean(key));

  const [corrections, leaves, attendance] = await prisma.$transaction([
    prisma.attendanceCorrection.deleteMany({ where: { employeeId } }),
    prisma.leaveRequest.deleteMany({ where: { employeeId } }),
    prisma.attendance.deleteMany({ where: { employeeId } }),
  ]);

  void Promise.allSettled(objectKeys.map((key) => cloudinaryStorage.remove(key)));

  await recordAudit({
    actorUserId: null,
    action: "employee.records_purged",
    entityType: "employee",
    entityId: employeeId,
    metadata: {
      corrections: corrections.count,
      leaves: leaves.count,
      attendance: attendance.count,
      photoObjects: objectKeys.length,
    },
    ip: null,
  });

  return jsonOk({
    employeeId,
    deleted: {
      corrections: corrections.count,
      leaves: leaves.count,
      attendance: attendance.count,
    },
  });
}
