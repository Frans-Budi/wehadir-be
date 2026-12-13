const ALLOWED_METHODS = "GET, POST, PATCH, DELETE, OPTIONS";
const ALLOWED_HEADERS = "Content-Type";

let cached: string[] | null = null;

function allowedOrigins(): string[] {
  if (!cached) {
    cached = (process.env.CORS_ALLOWED_ORIGINS ?? "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean);
  }

  return cached;
}

export function isAllowedOrigin(origin: string | null): boolean {
  return Boolean(origin) && allowedOrigins().includes(origin as string);
}

export function corsHeaders(origin: string): Record<string, string> {
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-credentials": "true",
    vary: "Origin",
  };
}

export function preflightResponse(request: Request): Response {
  const origin = request.headers.get("origin") as string;
  const requestedHeaders = request.headers.get("access-control-request-headers");

  return new Response(null, {
    status: 204,
    headers: {
      ...corsHeaders(origin),
      "access-control-allow-methods": ALLOWED_METHODS,
      "access-control-allow-headers": requestedHeaders ?? ALLOWED_HEADERS,
      "access-control-max-age": "600",
    },
  });
}
