"use client";

import { useEffect } from "react";

/**
 * 把網址列裡的 token 換成固定路徑。這一頁本身不載入 GA（見 SiteAnalytics），
 * 但使用者接著點到別頁、再按「上一頁」時 GA 已經載入，所以瀏覽紀錄裡也不能留著 token。
 */
export default function HideTokenInUrl({ path }: { path: string }) {
  useEffect(() => {
    window.history.replaceState(window.history.state, "", path);
  }, [path]);
  return null;
}
