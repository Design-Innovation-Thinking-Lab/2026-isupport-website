import type { NextConfig } from "next";

// 授權圖庫素材放在研究室 Supabase Storage 時（見 lib/stock-image.ts），允許 next/image 讀那個網址。
const stockBase = (process.env.NEXT_PUBLIC_STOCK_IMAGE_BASE_URL ?? "").trim().replace(/\/+$/, "");

const nextConfig: NextConfig = {
  ...(stockBase ? { images: { remotePatterns: [new URL(`${stockBase}/**`)] } } : {}),
  // The consent page reads content/consent-statement.md at request time; without
  // this the file is not traced into the deployment bundle and the page 500s.
  outputFileTracingIncludes: {
    "/research-consent": ["./content/**/*"],
  },
  // Pin the root to this folder. A git worktree under .claude/worktrees/ has its
  // own package-lock.json, and without this Next picks the outer checkout as root.
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
