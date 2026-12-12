import { env } from "@/lib/env";

async function probe(origin: string): Promise<boolean> {
  try {
    const response = await fetch(`${origin}/api/health`, {
      signal: AbortSignal.timeout(2_000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function GET() {
  const [auth, hr, attendance] = await Promise.all([
    probe(env.AUTH_SERVICE_URL),
    probe(env.HR_SERVICE_URL),
    probe(env.ATTENDANCE_SERVICE_URL),
  ]);

  const healthy = auth && hr && attendance;

  return Response.json(
    {
      status: healthy ? "ok" : "degraded",
      services: { auth, hr, attendance },
      service: "wehadir-gateway",
      time: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503 },
  );
}
