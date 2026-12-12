import { ApiReference } from "@scalar/nextjs-api-reference";

export const GET = ApiReference({
  url: "/api/openapi",
  pageTitle: "Wehadir API Docs",
  layout: "modern",
  theme: "default",
  showSidebar: true,
});
