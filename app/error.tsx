"use client";

import Link from "next/link";
import { useEffect } from "react";
import { TwWordmark } from "@/components/ui/TwIcon";

/**
 * 錯誤頁（新版 UI）：頁面載入時出錯（例如資料庫連不上）會顯示這一頁，取代 Next.js 預設的錯誤畫面。
 * 這一層在整站版面（導覽列、頁尾）之外，所以頁面自己帶站名和回首頁的連結。
 * 不把系統的錯誤訊息秀給使用者；詳細內容寫進主控台（伺服器端另有紀錄）。
 */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[error.tsx] 頁面載入失敗", error);
  }, [error]);

  return (
    <div className="tw-errpage">
      <header className="tw-errhead">
        <Link href="/" className="tw-logo">
          <TwWordmark />
        </Link>
      </header>
      <main className="tw-errmain">
        <div className="tw-errcard" role="alert">
          <svg className="tw-erricon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <circle cx="12" cy="12" r="9.5" />
            <path d="M12 7.2v5.6M12 16.4v.2" />
          </svg>
          <h1>這一頁暫時打不開</h1>
          <p>系統暫時沒有回應，過一會兒再試一次通常就能打開。</p>
          <div className="tw-erract">
            <button type="button" className="tw-fbtn" onClick={() => reset()}>
              重新載入這一頁
            </button>
            <Link href="/" className="tw-fbtn tw-fbtn-line tw-fbtn-link">
              回到首頁
            </Link>
          </div>
          <p className="tw-errtel">
            想先找人問：<a href="tel:1966">撥打 1966 長照專線 ☎</a>
          </p>
        </div>
      </main>
    </div>
  );
}
