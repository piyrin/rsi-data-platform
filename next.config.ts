import type { NextConfig } from "next";

const backend = process.env.RSI_TASK2_BACKEND ?? "http://127.0.0.1:30848";
const dynamicBackend = process.env.RSI_TASK3_BACKEND ?? "http://127.0.0.1:30845";

const nextConfig: NextConfig = {
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  experimental: { proxyTimeout: 600000 },
  typescript: {
    ignoreBuildErrors: true,
  },
  output: 'export',
  images: {
    unoptimized: true,
    localPatterns: [
      {
        pathname: "/horsecoder-storage/**",
      },
    ],
  },
  async rewrites() {
    if (process.env.NODE_ENV !== "development") {
      return [];
    }

    return [
      {
        source: "/course-dynamic/:path*",
        destination: dynamicBackend + "/:path*",
      },
      {
        source: "/dataTesting-core/:path*",
        destination: `${backend}/:path*`,
      }
    ];
  },
};

export default nextConfig;
