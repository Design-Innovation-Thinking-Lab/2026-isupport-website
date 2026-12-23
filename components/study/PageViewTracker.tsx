"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { isTrackedPath } from "@/lib/research/tracked-paths";

const ENDPOINT = "/api/track/page-view";

function report(path: string) {
  const payload = JSON.stringify({ path });
  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const queued = navigator.sendBeacon(ENDPOINT, new Blob([payload], { type: "application/json" }));
      if (queued) return;
    }
    void fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // 回報失敗不影響頁面
  }
}

// 只掛在已登入的 (main) 版面：路徑變化時回報白名單內的頁面。
// 伺服器還會再驗一次登入與白名單，這裡先擋掉不需要的請求。
export default function PageViewTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname && isTrackedPath(pathname)) report(pathname);
  }, [pathname]);

  return null;
}
