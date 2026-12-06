import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // app/global-not-found.tsx: the root layout lives under [locale].
    globalNotFound: true,
  },
  images: {
    // Strapi upload URLs contain a content hash, so optimized images never go
    // stale. A long TTL avoids re-fetching originals from Strapi (Railway).
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "http",
        hostname: "localhost",
        port: "1337",
      },
      {
        // Strapi media on Cloudflare R2 (public r2.dev bucket URL).
        protocol: "https",
        hostname: "*.r2.dev",
      },
      // Custom media domain for R2, if one is set up later.
      ...(process.env.MEDIA_HOSTNAME
        ? [{ protocol: "https" as const, hostname: process.env.MEDIA_HOSTNAME }]
        : []),
      {
        protocol: "https",
        hostname: "daguet-antique-production.up.railway.app",
      },
    ],
  },
};

export default nextConfig;
