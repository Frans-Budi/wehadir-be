import { NextResponse, type NextRequest } from "next/server";
import { corsHeaders, isAllowedOrigin, preflightResponse } from "@/lib/cors";

export function proxy(request: NextRequest) {
  const origin = request.headers.get("origin");

  if (!isAllowedOrigin(origin)) return NextResponse.next();

  if (request.method === "OPTIONS") {
    return preflightResponse(request);
  }

  const response = NextResponse.next();

  for (const [key, value] of Object.entries(corsHeaders(origin as string))) {
    response.headers.set(key, value);
  }

  return response;
}

export const config = {
  matcher: ["/api/:path*"],
};
