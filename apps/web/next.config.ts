import { resolve } from "node:path";
import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";

// Monorepo root .env (API + web share AGENCY_SIGNUP_CODE, etc.).
loadEnvConfig(resolve(__dirname, "../.."));

const nextConfig: NextConfig = {
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  async rewrites() {
    const api = process.env.API_PROXY_URL ?? "http://127.0.0.1:3001";
    return [{ source: "/api/:path*", destination: `${api}/:path*` }];
  },
  allowedDevOrigins: ["127.0.0.1"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
