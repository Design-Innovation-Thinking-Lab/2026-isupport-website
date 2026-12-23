"use client";

import { useCallback, useEffect, useState } from "react";
import type { Region } from "@/lib/care/check";
import { loadRegion, saveRegion } from "@/lib/care/storage";
import { trackEvent } from "@/lib/analytics/events";

/** 同一頁有好幾個元件用地區時（例如找人照顧的縣市選擇與下方的直接申請長照），改一個要通知其他的。 */
const REGION_EVENT = "care:region-change";

/**
 * 這次瀏覽的地區（縣市、行政區），存在 sessionStorage，各頁共用：選一次就沿用，重新整理還在，關掉分頁就清掉。
 * 同一頁的每個使用者都會收到更新（REGION_EVENT），不會一個顯示新北、另一個還停在臺北。
 * ready 為 false 時還沒讀過 sessionStorage（伺服器端與第一次畫面），頁面先不要依地區決定內容。
 */
export function useRegion(): { region: Region; ready: boolean; setRegion: (r: Region) => void } {
  const [region, setRegionState] = useState<Region>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // sessionStorage 只有載入後讀得到
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRegionState(loadRegion());
    setReady(true);
    const onChange = (e: Event) => setRegionState((e as CustomEvent<Region>).detail);
    window.addEventListener(REGION_EVENT, onChange);
    return () => window.removeEventListener(REGION_EVENT, onChange);
  }, []);

  const setRegion = useCallback((r: Region) => {
    // 換到不同縣市才記 GA（選同一個不記）
    if (r.city && r.city !== loadRegion().city) trackEvent("region_change", { city: r.city });
    saveRegion(r);
    // 自己也是透過事件更新，同一頁所有元件拿到同一份
    window.dispatchEvent(new CustomEvent<Region>(REGION_EVENT, { detail: r }));
  }, []);

  return { region, ready, setRegion };
}
