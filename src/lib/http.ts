import { ZodError } from "zod";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function toErrorResponse(error: unknown): Response {
  if (error instanceof ApiError) {
    return Response.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
      { status: error.status },
    );
  }

  if (error instanceof ZodError) {
    const first = error.issues[0];
    const field = first?.path.length ? first.path.join(".") : undefined;

    return Response.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Data yang dikirim tidak valid.",
          ...(field ? { details: { field } } : {}),
        },
      },
      { status: 400 },
    );
  }

  console.error("[api] unhandled error:", error);

  return Response.json(
    {
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Terjadi kesalahan internal. Silakan coba lagi nanti.",
      },
    },
    { status: 500 },
  );
}

export function withApiErrors<Args extends unknown[]>(
  handler: (...args: Args) => Promise<Response>,
) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      return toErrorResponse(error);
    }
  };
}

export function jsonOk(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

export function jsonWithCookies(data: unknown, source: Response, status = 200): Response {
  const headers = new Headers({ "content-type": "application/json" });

  for (const cookie of source.headers.getSetCookie()) {
    headers.append("set-cookie", cookie);
  }

  return new Response(JSON.stringify(data), { status, headers });
}

export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, "INVALID_BODY", "Body request harus berupa JSON yang valid.");
  }
}
