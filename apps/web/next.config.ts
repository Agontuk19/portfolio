import path from "node:path";
import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/security/headers";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  poweredByHeader: false,
  reactStrictMode: true,
  // CLAUDE.md is the only source of instructions for coding agents.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Images are stored in the sizes they are shown in. This also closes the public resizer,
  // which strangers could use to spend the free allowance.
  images: { unoptimized: true },
  headers() {
    return Promise.resolve([{ source: "/:path*", headers: [...securityHeaders] }]);
  },
};

export default nextConfig;
