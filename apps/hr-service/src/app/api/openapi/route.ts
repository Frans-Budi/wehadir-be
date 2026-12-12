import { generateOpenApiDocument } from "@/lib/openapi";

export const GET = (): Response => {
  const document = generateOpenApiDocument();

  return Response.json(document, {
    headers: { "cache-control": "no-store" },
  });
};
