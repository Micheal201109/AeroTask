import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Let the desktop preview load dev resources from 127.0.0.1.
  allowedDevOrigins: ["127.0.0.1"],
};

export default nextConfig;
