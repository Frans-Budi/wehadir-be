import { prisma } from "@wehadir/db";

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
      service: "wehadir-attendance-service",
      time: new Date().toISOString(),
    },
    { status: db ? 200 : 503 },
  );
}
