import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // next dev가 AGENTS.md를 만들지 않게 끈다.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    // 인증서 사진(최대 8MB)을 서버 액션으로 보내므로 기본 1MB 제한을 늘린다.
    serverActions: { bodySizeLimit: "10mb" },
  },
  cacheComponents: true,
  partialPrefetching: true,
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
