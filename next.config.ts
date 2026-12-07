import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Disable source maps in production — reduces bundle size by 30-50%
  productionBrowserSourceMaps: false,

  // Enable gzip/brotli compression
  compress: true,

  // Optimize tree-shaking for large icon/chart packages
  experimental: {
    optimizePackageImports: ["lucide-react", "recharts"],
  },

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
    // Serve modern formats — browsers that support avif/webp get 50-80% smaller images
    formats: ["image/avif", "image/webp"],
    // Cache optimised images for 1 year at the CDN layer
    minimumCacheTTL: 60 * 60 * 24 * 365,
  },

  // Redirect legacy (pre-v1) API paths so old bookmarks/integrations still work
  async redirects() {
    return [
      {
        source: "/api/admin/:path*",
        destination: "/api/v1/admin/:path*",
        permanent: true,
      },
      {
        source: "/api/customer/:path*",
        destination: "/api/v1/customer/:path*",
        permanent: true,
      },
    ];
  },

  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
    ];
  },
};

export default nextConfig;
