import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Production Docker deployment (Coolify): standalone output traces the whole
  // monorepo, since @wehadir/db and @wehadir/shared are workspace sources.
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../../"),
};

export default nextConfig;
