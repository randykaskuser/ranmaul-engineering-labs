import type { NextConfig } from "next";
import { releaseSettings } from "./lib/schedule.mjs";

// Fixed once per build, so every page of a build agrees on which articles are public.
const release = releaseSettings(process.env);

const nextConfig: NextConfig = {
  output: 'export',
  images: { unoptimized: true },
  transpilePackages: ['next-mdx-remote', 'rehype-pretty-code', 'shiki'],
  poweredByHeader: false,
  env: {
    BUILD_NOW: release.now.toISOString(),
    BUILD_SHOWS_SCHEDULED: release.showScheduled ? "1" : "",
  },
};

export default nextConfig;
