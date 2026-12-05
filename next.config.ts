import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Do not advertise the framework in every response ("x-powered-by: Next.js").
  poweredByHeader: false,
};

export default nextConfig;
