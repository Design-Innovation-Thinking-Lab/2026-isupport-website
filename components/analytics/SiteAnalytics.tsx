"use client";

import { usePathname } from "next/navigation";
import { GoogleAnalytics } from "@next/third-parties/google";
import GaClickTracker from "@/components/analytics/GaClickTracker";

// GA 載入時會自動送出目前頁面的完整網址；這些頁的網址含有 token，所以不載入。
const TOKEN_PATH_PREFIXES = ["/set-password/"];

export default function SiteAnalytics({ gaId }: { gaId: string }) {
  const pathname = usePathname();
  if (TOKEN_PATH_PREFIXES.some((prefix) => pathname?.startsWith(prefix))) return null;
  return (
    <>
      <GoogleAnalytics gaId={gaId} />
      <GaClickTracker />
    </>
  );
}
