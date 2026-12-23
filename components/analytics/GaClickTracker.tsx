"use client";

import { useEffect } from "react";
import { callCategory, currentPage, trackEvent } from "@/lib/analytics/events";

/**
 * 全站點擊監聽：點 tel: 連結送 click_call，點 data-ga="apply" 的官方申請連結送 click_apply。
 * 不必在每個按鈕各自寫事件；新按鈕只要用 tel: 或加 data-ga 屬性就會被記到。
 */
export default function GaClickTracker() {
  useEffect(() => {
    function onClick(e: MouseEvent) {
      const target = e.target as Element | null;
      const link = target?.closest?.("a");
      if (!link) return;
      const href = link.getAttribute("href") ?? "";
      if (/^tel:/i.test(href)) {
        trackEvent("click_call", { category: callCategory(href, link.getAttribute("data-ga-category")), page: currentPage() });
        return;
      }
      if (link.getAttribute("data-ga") === "apply") {
        const params: { service?: string; city?: string; page: string } = { page: currentPage() };
        const service = link.getAttribute("data-ga-service");
        const city = link.getAttribute("data-ga-city");
        if (service) params.service = service;
        if (city) params.city = city;
        trackEvent("click_apply", params);
      }
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
