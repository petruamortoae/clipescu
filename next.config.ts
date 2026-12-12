import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  // Covers and thumbnails come from Supabase Storage (cloud or local), so skip
  // the optimizer: no host allowlist to maintain and no image work on the server.
  images: { unoptimized: true },
  experimental: {
    // Hostinger's build server blocks the loopback sockets that child processes need.
    turbopackPluginRuntimeStrategy: "workerThreads",
    serverActions: {
      // Production sits behind Hostinger's reverse proxy.
      allowedOrigins: ["clipescu.ro", "www.clipescu.ro"],
    },
  },
};

export default nextConfig;
