import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Do not advertise the framework in every response ("x-powered-by: Next.js").
  poweredByHeader: false,
  // Only the Docker build sets this. `yarn start` and the e2e tests keep the normal output.
  ...(process.env.NEXT_OUTPUT === "standalone" ? { output: "standalone" as const } : {}),
  // The server reads these files at run time, so they belong in the build output.
  outputFileTracingIncludes: {
    "/api/chat": ["./knowledge/*.md"],
    "/knowledge": ["./knowledge/*.md"],
  },
};

export default nextConfig;
