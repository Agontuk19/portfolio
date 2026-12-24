import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  poweredByHeader: false,
  reactStrictMode: true,
  // CLAUDE.md is the only source of instructions for coding agents.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
