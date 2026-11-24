import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Avoid fragile `/_next/image?url=/images/...` on hosts that mishandle public assets
  images: {
    unoptimized: true,
  },
  experimental: {
    cpus: 1,
    workerThreads: false,
  },
  webpack(config) {
    config.module.rules.push({
      test: /\.svg$/,
      use: ["@svgr/webpack"],
    });
    return config;
  },
};

export default nextConfig;
