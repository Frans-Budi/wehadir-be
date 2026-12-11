import { prisma } from "@/lib/prisma";

export async function GET() {
  let db = false;

  try {
    await prisma.$queryRaw`SELECT 1`;
    db = true;
  } catch (error) {
    console.error("[health] database probe failed:", error);
  }

  return Response.json(
    {
      status: db ? "ok" : "degraded",
      db,
      service: "absensi-wfh-backend",
      time: new Date().toISOString(),
    },
    { status: db ? 200 : 503 },
  );
}
